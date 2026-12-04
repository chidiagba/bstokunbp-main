# VIN-free duplicate detection

Implemented and deployed on 18 November 2026 for project `yokonoqfgorybetdgciv`.

## What runs

`202611180002_photo_duplicate_detection.sql` adds private `listing_image_hashes`, a durable `duplicate_check_jobs` queue, protected review columns on `listings`, atomic matching/finalization RPCs, and database visibility rules. `202611180003_duplicate_worker.sql` schedules the scanner every minute through pg_cron + pg_net. Its credential lives in Supabase Vault and the function's secret store, never in the app or git.

The `check-duplicates` Edge Function authenticates the seller, checks ownership, and loads photo URLs from the saved listing. It ignores any caller-supplied photo list. A caller cannot substitute blank photos or hashes. Inserts and changes to saved photos, make, model, year, color, mileage or seller automatically enqueue a scan even if an older client never calls the function. The updated app also invokes it immediately after saving.

Matching uses 64-bit dHash with average pooling. Distances 0–4 are strong and 5–8 are loose. Multiple copies of the same hash count once. Blank/non-informative hashes are not compared. Two strong photo matches, or one strong match plus matching details, produce `likely_duplicate`. The supplied function also treats one strong match as likely when it is the only informative photo; this implementation preserves that rule. A loose photo or details-only match produces `possible_duplicate`.

Details match when make/model/color agree case-insensitively, year agrees, mileage differs by at most 2,000 km, and the account or normalized profile/dealer phone agrees. Empty phone numbers never match. Identical specifications from different accounts with different phones alone do not flag a listing. Earlier `(created_at, id)` order determines the original. `202611180004_duplicate_order_protection.sql` forces server creation times and prevents sellers from changing them to evade this ordering. A late scan of an older listing requeues newer photo matches, so concurrent uploads and backfill converge.

No VIN or chassis number is needed. Historical private VIN records remain separate and intact.

## Visibility and failures

- `clear`, `possible_duplicate`, `approved`: public. Possible duplicates also appear in review.
- `likely_duplicate`: held for admin review.
- `unchecked`: new/changed listing awaiting a complete scan; visible to its seller, hidden from the public.

Existing inventory was left visible initially and queued for background scanning. Backfill continues automatically; it is not instantaneous. Failed or partial photo checks never produce a clear verdict. Successful partial fingerprints are cached for retries. Jobs lease for four minutes, retry at five-minute intervals and stop after eight worker attempts; unresolved listings remain in the admin review queue with errors. This prevents unsupported or inaccessible photos being silently accepted. Source photos are unchanged.

Supabase Storage image transformations are enabled on this project and produce small JPEG thumbnails before decoding. This avoids the hosted Edge CPU budget and supports existing HEIC photos. New local uploads are also converted to JPEG with Expo ImageManipulator. Downloads require HTTPS on `ALLOWED_IMAGE_HOSTS` (defaults to the project host), disallow redirects, and enforce a streamed 15 MB limit, a timeout, a decoded-pixel limit and 20 photos per listing. The current app limits new listings to 10 photos. This deployment depends on Storage image transformations remaining enabled.

## Review

Settings → Duplicate Listing Review is available only to users whose **server-controlled** `app_metadata.role` is `admin`. Grant that role through the Supabase Auth admin API/dashboard; never use editable `user_metadata` for authorization. No arbitrary account was granted admin rights during setup.

The review page displays evidence, links to matching listings, scan failures and an Approve action. Approval is handled by the authenticated Edge Function using its service role. The approval request includes the reviewed revision; an intervening edit rejects the approval. Relevant changes to an approved listing reset checking. Sellers cannot write review fields or read the hash/job tables. Owners can still edit/delete their own held listings.

For operational review without the app, use the Supabase dashboard's privileged SQL editor:

```sql
select id, title, duplicate_status, duplicate_of, duplicate_reasons, duplicate_errors,
       duplicate_revision, duplicate_checked_at
from public.listings
where duplicate_status in ('likely_duplicate', 'possible_duplicate', 'unchecked')
order by created_at desc;

select attempts, last_error, count(*)
from public.duplicate_check_jobs
group by attempts, last_error;
```

## Validation

- Deno fingerprint tests: resize, brightness, JPEG recompression, blank hashes, invalid bitmaps, host restrictions and streamed size limits.
- Isolated PostgreSQL tests in `check-photo-duplicates.sql`: photo/detail matches, normalized cross-account phones, no VIN input, private hashes/RPCs, public hiding, seller tampering, durable jobs, failed checks, approval, stale scans and approvals, edit invalidation, late-original requeue, backdating attempts and deletion. Run only against the isolated fixture schema, never production.
- Live Edge Function processed existing listing photos successfully, including a real legacy HEIC transformation check. A rollback-only production smoke test reused actual stored photo fingerprints, confirmed a VIN-free clone became `likely_duplicate`, and confirmed guests could not read it. No test listing was committed.
- Android bundle/export and release APK build; targeted ESLint and marketplace regression script. iOS CocoaPods updated for the converter. App TypeScript checking still reports the pre-existing FavoritesContext cast and missing mock seller IDs; Edge Functions are checked separately with Deno.

This is similarity detection, not proof of vehicle ownership. Different photos of the same vehicle may evade photo matching; shared stock photos can require an admin decision. Photo and detail evidence is retained for that review.

Run the fingerprint checks with:

```sh
npx deno test --config supabase/functions/check-duplicates/deno.json --allow-env --allow-net=deno.land supabase/functions/check-duplicates/hash_test.ts
npx deno check --config supabase/functions/check-duplicates/deno.json supabase/functions/check-duplicates/index.ts
```

For database tests, create a **fresh disposable** PostgreSQL database, then run `scripts/photo-duplicate-fixture.sql`, `supabase/migrations/202611180002_photo_duplicate_detection.sql`, `supabase/migrations/202611180004_duplicate_order_protection.sql`, and `scripts/check-photo-duplicates.sql` in that order with `psql -v ON_ERROR_STOP=1`. The fixture creates simplified auth functions and test roles and must never run against a production database.
