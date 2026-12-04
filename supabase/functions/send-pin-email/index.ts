import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function buildVerificationPinHtml(recipientName: string, pin: string) {
  return `
  <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 480px; margin: 0 auto;">
    <p>Dear ${recipientName},</p>
    <p>Thank you for registering on <strong>BSTokunbo</strong>! To complete your account verification, enter the 8-digit PIN below:</p>
    <div style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #1d4ed8; background: #f1f5f9; padding: 24px; text-align: center; border-radius: 8px; margin: 20px 0; border: 2px solid #bfdbfe;">
      ${pin}
    </div>
    <p>This PIN is valid for <strong>10 minutes</strong>. Enter it in the BSTokunbo app to verify your email and activate your account.</p>
    <p style="color: #64748b; font-size: 13px;">If you did not create a BSTokunbo account, please ignore this email.</p>
    <p>
      Best regards,<br />
      BSTokunbo Team<br />
      bstokunbo.com
    </p>
  </div>`;
}

function buildVerificationPinText(recipientName: string, pin: string) {
  return `Dear ${recipientName},

Thank you for registering on BSTokunbo! To complete your account verification, enter the 8-digit PIN below:

${pin}

This PIN is valid for 10 minutes. Enter it in the BSTokunbo app to verify your email and activate your account.

If you did not create a BSTokunbo account, please ignore this email.

Best regards,
BSTokunbo Team
bstokunbo.com`;
}

function buildRecoveryPinHtml(recipientName: string, pin: string) {
  return `
  <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a; max-width: 480px; margin: 0 auto;">
    <p>Dear ${recipientName},</p>
    <p>We received a request to reset your <strong>BSTokunbo</strong> password. Enter the 8-digit PIN below to proceed:</p>
    <div style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #dc2626; background: #fef2f2; padding: 24px; text-align: center; border-radius: 8px; margin: 20px 0; border: 2px solid #fecaca;">
      ${pin}
    </div>
    <p>This PIN is valid for <strong>10 minutes</strong>. After entering it, you will be prompted to set a new password.</p>
    <p style="color: #64748b; font-size: 13px;">If you did not request a password reset, please ignore this email. Your password will remain unchanged.</p>
    <p>
      Best regards,<br />
      BSTokunbo Team<br />
      bstokunbo.com
    </p>
  </div>`;
}

function buildRecoveryPinText(recipientName: string, pin: string) {
  return `Dear ${recipientName},

We received a request to reset your BSTokunbo password. Enter the 8-digit PIN below to proceed:

${pin}

This PIN is valid for 10 minutes. After entering it, you will be prompted to set a new password.

If you did not request a password reset, please ignore this email. Your password will remain unchanged.

Best regards,
BSTokunbo Team
bstokunbo.com`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const sendgridApiKey = Deno.env.get('SENDGRID_API_KEY') ?? '';
  const fromEmail = Deno.env.get('WELCOME_FROM_EMAIL') ?? '';
  const fromName = Deno.env.get('WELCOME_FROM_NAME') ?? 'BSTokunbo';
  const replyToEmail = Deno.env.get('WELCOME_REPLY_TO_EMAIL') ?? fromEmail;

  if (!supabaseUrl || !supabaseServiceRoleKey || !sendgridApiKey || !fromEmail) {
    return jsonResponse(500, { error: 'Missing required function secrets' });
  }

  let body: { email?: string; type?: string; fullName?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON body' });
  }

  const { email, type, fullName } = body;

  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return jsonResponse(400, { error: 'A valid email address is required' });
  }

  if (!type || (type !== 'signup' && type !== 'recovery')) {
    return jsonResponse(400, { error: 'Type must be "signup" or "recovery"' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey);

  // Use magiclink OTP for first-time verification (no password input needed)
  // and recovery OTP for password reset.
  const linkType = type === 'signup' ? 'magiclink' : 'recovery';

  const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
    type: linkType as 'magiclink' | 'recovery',
    email: normalizedEmail,
  });

  if (linkError) {
    // For recovery, a "user not found" error should return a generic success
    // to avoid leaking whether an email is registered.
    if (type === 'recovery') {
      return jsonResponse(200, { success: true });
    }
    return jsonResponse(500, {
      error: 'Failed to generate verification PIN',
      hint: linkError.message,
    });
  }

  const pin = linkData?.properties?.email_otp;
  if (!pin) {
    if (type === 'recovery') {
      return jsonResponse(200, { success: true });
    }
    return jsonResponse(500, { error: 'No OTP returned from Supabase' });
  }

  // Resolve the recipient display name.
  const recipientName =
    typeof fullName === 'string' && fullName.trim()
      ? fullName.trim()
      : normalizedEmail.split('@')[0];

  const isSignup = type === 'signup';
  const subject = isSignup
    ? 'Your BSTokunbo Email Verification PIN'
    : 'Reset Your BSTokunbo Password';
  const htmlContent = isSignup
    ? buildVerificationPinHtml(recipientName, pin)
    : buildRecoveryPinHtml(recipientName, pin);
  const textContent = isSignup
    ? buildVerificationPinText(recipientName, pin)
    : buildRecoveryPinText(recipientName, pin);

  const sendgridResponse = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sendgridApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      personalizations: [
        {
          to: [{ email: normalizedEmail, name: recipientName }],
          subject,
        },
      ],
      from: { email: fromEmail, name: fromName },
      reply_to: { email: replyToEmail },
      content: [
        { type: 'text/plain', value: textContent },
        { type: 'text/html', value: htmlContent },
      ],
    }),
  });

  if (!sendgridResponse.ok) {
    const providerError = await sendgridResponse.text();
    return jsonResponse(500, {
      error: 'Failed to send PIN email via SendGrid',
      hint: 'Ensure WELCOME_FROM_EMAIL is a verified SendGrid Single Sender.',
      providerError,
    });
  }

  return jsonResponse(200, { success: true });
});
