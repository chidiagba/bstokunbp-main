import { getSupabaseEmailRedirectUrl, supabase, supabaseAnonKey, supabaseUrl } from './supabase';

export const isValidEmailPin = (pin: string) => /^\d{6,8}$/.test(pin);

export async function sendPinEmail(email: string, type: 'signup' | 'recovery', fullName?: string, allowNativeFallback = true) {
  let deliveryError = 'Unable to request your PIN. Check your connection and try again.';
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/send-pin-email`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supabaseAnonKey}`,
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, type, fullName }),
    });
    const result = await response.json();
    if (response.ok && result.success === true) return { ok: true as const };
    if (typeof result.error === 'string') deliveryError = result.error;
  } catch {
    // Try the native mail service if the custom delivery service is unavailable.
  }

  if (!allowNativeFallback) return { ok: false as const, error: deliveryError };

  try {
    const redirectTo = getSupabaseEmailRedirectUrl();
    const { error } = type === 'signup'
      ? await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (!error) return { ok: true as const };
    return { ok: false as const, error: error.message };
  } catch {
    return { ok: false as const, error: 'Unable to request your PIN. Check your connection and try again.' };
  }
}
