import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function buildWelcomeText(fullName: string) {
  return `Subject: Welcome to BSTokunbo - Your Trusted Car Marketplace in Nigeria!

Dear ${fullName},

Welcome to BSTokunbo!

I am Coolman Chidiagba, CEO and Founder of BSTokunbo, and I am excited to have you join our platform.

Whether you are using our mobile app or web platform, we are here to make buying and selling quality vehicles across Nigeria easy, reliable, and hassle-free. Browse thousands of cars - from tokunbo imports to local options - available in all 36 states.

Start exploring great deals today, list your own vehicle with ease, or connect with trusted buyers and sellers nationwide.

If you need any assistance, our support team is always ready to help.

Here is to finding your perfect ride!

Best regards,
Coolman Chidiagba
CEO and Founder
BSTokunbo
bstokunbo.com

Download our mobile app for on-the-go access:
[Google Play / App Store links]`;
}

function buildWelcomeHtml(fullName: string) {
  return `
  <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
    <p>Dear ${fullName},</p>
    <p>Welcome to BSTokunbo!</p>
    <p>I am Coolman Chidiagba, CEO and Founder of BSTokunbo, and I am excited to have you join our platform.</p>
    <p>Whether you are using our mobile app or web platform, we are here to make buying and selling quality vehicles across Nigeria easy, reliable, and hassle-free. Browse thousands of cars - from tokunbo imports to local options - available in all 36 states.</p>
    <p>Start exploring great deals today, list your own vehicle with ease, or connect with trusted buyers and sellers nationwide.</p>
    <p>If you need any assistance, our support team is always ready to help.</p>
    <p>Here is to finding your perfect ride!</p>
    <p>
      Best regards,<br />
      Coolman Chidiagba<br />
      CEO and Founder<br />
      BSTokunbo<br />
      bstokunbo.com
    </p>
    <p>Download our mobile app for on-the-go access:<br />[Google Play / App Store links]</p>
  </div>`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const sendgridApiKey = Deno.env.get('SENDGRID_API_KEY') ?? '';
  const fromEmail = Deno.env.get('WELCOME_FROM_EMAIL') ?? '';
  const fromName = Deno.env.get('WELCOME_FROM_NAME') ?? 'BSTokunbo';
  const replyToEmail = Deno.env.get('WELCOME_REPLY_TO_EMAIL') ?? fromEmail;

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey || !sendgridApiKey || !fromEmail) {
    return jsonResponse(500, { error: 'Missing required function secrets' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse(401, { error: 'Missing Authorization header' });
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return jsonResponse(401, { error: 'Invalid auth token' });
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

  if (user.app_metadata?.welcome_email_sent === true) {
    return jsonResponse(200, { success: true, alreadySent: true });
  }

  const { data: profile } = await adminClient
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .maybeSingle();

  const fullNameFromProfile = typeof profile?.full_name === 'string' ? profile.full_name.trim() : '';
  const fullNameFromMeta = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  const fallbackName = user.email?.split('@')[0] ?? 'there';
  const recipientName = fullNameFromProfile || fullNameFromMeta || fallbackName;

  const sendgridResponse = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sendgridApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      personalizations: [
        {
          to: [{ email: user.email, name: recipientName }],
          subject: 'Welcome to BSTokunbo - Your Trusted Car Marketplace in Nigeria!',
        },
      ],
      from: {
        email: fromEmail,
        name: fromName,
      },
      reply_to: {
        email: replyToEmail,
      },
      content: [
        {
          type: 'text/plain',
          value: buildWelcomeText(recipientName),
        },
        {
          type: 'text/html',
          value: buildWelcomeHtml(recipientName),
        },
      ],
    }),
  });

  if (!sendgridResponse.ok) {
    const sendgridError = await sendgridResponse.text();
    return jsonResponse(500, {
      error: 'Failed to send welcome email',
      hint: 'Use a SendGrid verified Single Sender for WELCOME_FROM_EMAIL. Domain authentication is optional.',
      providerError: sendgridError,
    });
  }

  const { error: updateError } = await adminClient.auth.admin.updateUserById(user.id, {
    app_metadata: {
      ...(user.app_metadata ?? {}),
      welcome_email_sent: true,
      welcome_email_sent_at: new Date().toISOString(),
    },
  });

  if (updateError) {
    return jsonResponse(500, { error: `Welcome email sent but failed to persist state: ${updateError.message}` });
  }

  return jsonResponse(200, { success: true, alreadySent: false });
});
