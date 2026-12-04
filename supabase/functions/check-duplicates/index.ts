import { createClient } from 'npm:@supabase/supabase-js@2.50.0';
import { hashImageFromUrl } from './image.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const workerSecret = Deno.env.get('DUPLICATE_WORKER_SECRET');
const allowedHosts = (Deno.env.get('ALLOWED_IMAGE_HOSTS') || new URL(url).host).split(',').map(h => h.trim().toLowerCase()).filter(Boolean);
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } }); }

function message(status: string) {
  if (status === 'likely_duplicate') return 'This vehicle appears to be listed already. Your listing is held for admin review.';
  if (status === 'possible_duplicate') return 'Your listing is live. Similar photos or details were found and flagged for review.';
  if (status === 'unchecked') return 'Your listing is saved and awaiting photo checks. It will appear publicly after the check or admin approval.';
  return 'Your listing is live.';
}

async function scan(listingId: string) {
  const { data: listing, error } = await admin.from('listings')
    .select('id,user_id,image_urls,duplicate_revision,duplicate_status').eq('id', listingId).maybeSingle();
  if (error) throw error;
  if (!listing) return { stale: true };
  if (listing.duplicate_status === 'approved') {
    await admin.from('duplicate_check_jobs').delete().eq('listing_id', listingId).eq('revision', listing.duplicate_revision);
    return { status: 'approved', message: message('approved') };
  }
  // Never accept a caller-supplied photo list: fingerprint the actual saved photos.
  const photos = [...new Set((listing.image_urls || []) as string[])];
  const hashes: { url: string; hash: string }[] = [];
  const errors: { url: string; error: string }[] = [];
  const { data: cached } = await admin.from('listing_image_hashes').select('url,dhash,revision').eq('listing_id', listingId);
  const cachedByUrl = new Map((cached || []).filter(h => h.revision === listing.duplicate_revision).map(h => [h.url, h.dhash]));
  const deadline = Date.now() + 35000;
  for (const photo of photos.slice(0, 20)) {
    if (Date.now() > deadline) { errors.push({ url: photo, error: 'Photo check deferred to the next attempt' }); continue; }
    try { hashes.push({ url: photo, hash: cachedByUrl.get(photo) || await hashImageFromUrl(photo, allowedHosts, new URL(url).host) }); }
    catch (error) { errors.push({ url: photo, error: error instanceof Error ? error.message : 'Photo scan failed' }); }
  }
  if (photos.length > 20) errors.push({ url: '', error: 'At most 20 photos can be checked' });
  if (!photos.length) errors.push({ url: '', error: 'No saved photos to check' });
  const { data, error: completedError } = await admin.rpc('complete_duplicate_check', {
    p_listing_id: listing.id, p_revision: listing.duplicate_revision, p_hashes: hashes, p_errors: errors,
  });
  if (completedError) throw completedError;
  return { ...data, message: data.stale ? 'Listing changed; its latest version is queued for checking.' : message(data.status) };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const isWorker = !!workerSecret && req.headers.get('x-duplicate-worker-secret') === workerSecret;
    if (isWorker) {
      const { data: jobs, error } = await admin.rpc('claim_duplicate_check_jobs', { p_limit: 3 });
      if (error) throw error;
      const results = [];
      for (const job of jobs || []) {
        try { results.push({ listing_id: job.listing_id, ...await scan(job.listing_id) }); }
        catch (error) {
          const detail = error instanceof Error ? error.message : 'Scan failed';
          await admin.from('duplicate_check_jobs').update({ leased_until: null, available_at: new Date(Date.now() + 300000).toISOString(), last_error: detail })
            .eq('listing_id', job.listing_id).eq('revision', job.revision);
          results.push({ listing_id: job.listing_id, error: detail });
        }
      }
      return json({ processed: results.length, results });
    }

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } }, auth: { persistSession: false } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user || user.is_anonymous) return json({ error: 'Sign in to an account first' }, 401);
    let body: { listing_id?: unknown; car_id?: unknown; action?: unknown; revision?: unknown };
    try { body = await req.json(); } catch { return json({ error: 'Body must be JSON' }, 400); }
    const listingId = body.listing_id ?? body.car_id;
    if (typeof listingId !== 'string' || !uuid.test(listingId)) return json({ error: 'A valid listing_id is required' }, 400);
    const { data: listing, error } = await admin.from('listings').select('user_id,duplicate_status,duplicate_revision,duplicate_reasons,duplicate_errors').eq('id', listingId).maybeSingle();
    if (error) throw error;
    if (!listing) return json({ error: 'Listing not found' }, 404);
    if (body.action === 'approve') {
      if (user.app_metadata?.role !== 'admin') return json({ error: 'Admin access required' }, 403);
      if (!Number.isSafeInteger(body.revision)) return json({ error: 'Review revision is required' }, 400);
      const { error: approvalError } = await admin.rpc('approve_duplicate_listing', { p_listing_id: listingId, p_revision: body.revision });
      if (approvalError) return json({ error: 'Listing changed; refresh before approving.' }, 409);
      return json({ status: 'approved', message: 'Listing approved and published.' });
    }
    if (listing.user_id !== user.id) return json({ error: 'Not your listing' }, 403);
    if (listing.duplicate_status !== 'unchecked') return json({ status: listing.duplicate_status, message: message(listing.duplicate_status) });
    // The background queue remains authoritative if an app is closed or offline.
    return json(await scan(listingId));
  } catch (error) {
    console.error('Duplicate check failed', error);
    return json({ error: 'Duplicate check could not finish. The saved listing remains queued.' }, 500);
  }
});
