const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const source = ts.transpileModule(fs.readFileSync('lib/emailPin.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
let fallbackCalls = [];
let error = null;
const auth = {
  resend: async args => { fallbackCalls.push(['signup', args]); return { error }; },
  resetPasswordForEmail: async (...args) => { fallbackCalls.push(['recovery', ...args]); return { error }; },
};
const mod = { exports: {} };
new Function('module', 'exports', 'require', source)(mod, mod.exports, () => ({
  supabase: { auth }, supabaseUrl: 'https://example.test', supabaseAnonKey: 'test',
  getSupabaseEmailRedirectUrl: () => 'rork-app://auth',
}));
const { sendPinEmail, isValidEmailPin } = mod.exports;
(async () => {
  for (const pin of ['012345', '01234567']) assert.equal(isValidEmailPin(pin), true);
  for (const pin of ['', '12345', '123456789', 'abcdef', '12345 ']) assert.equal(isValidEmailPin(pin), false);
  global.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });
  assert.equal((await sendPinEmail('test@example.com', 'signup')).ok, true);
  assert.equal(fallbackCalls.length, 0);
  global.fetch = async () => ({ ok: false, json: async () => ({ error: 'Provider unavailable' }) });
  assert.equal((await sendPinEmail('test@example.com', 'signup')).ok, true);
  assert.equal(fallbackCalls[0][1].type, 'signup');
  const callsBeforeQuotaRetry = fallbackCalls.length;
  assert.deepEqual(await sendPinEmail('test@example.com', 'signup', 'Dealer', false), {
    ok: false, error: 'Provider unavailable',
  });
  assert.equal(fallbackCalls.length, callsBeforeQuotaRetry, 'Quota retries must not call the rate-limited native mailer');
  global.fetch = async () => { throw new Error('Network'); };
  assert.equal((await sendPinEmail('test@example.com', 'recovery')).ok, true);
  assert.equal(fallbackCalls[1][0], 'recovery');
  error = { message: 'Email rate limit exceeded' };
  assert.deepEqual(await sendPinEmail('test@example.com', 'signup'), { ok: false, error: error.message });
  const context = fs.readFileSync('contexts/AuthContext.tsx', 'utf8');
  assert.match(context, /token: sanitizedPin,\s*type: 'email'/);
  console.log('PIN validation, delivery success, signup/recovery fallback, errors and email verification type passed.');
})().catch(err => { console.error(err); process.exitCode = 1; });
