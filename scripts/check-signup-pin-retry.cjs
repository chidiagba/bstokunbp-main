const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const phoneModule = { exports: {} };
new Function('exports', ts.transpileModule(fs.readFileSync('lib/phone.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText)(phoneModule.exports);
const { normalizePhone } = phoneModule.exports;

const context = fs.readFileSync('contexts/AuthContext.tsx', 'utf8');
const start = context.indexOf('  const signUp = useCallback(');
const end = context.indexOf('  const resendConfirmationEmail', start);
const source = ts.transpileModule(context.slice(start, end), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

async function check(accountError, deliveryOk, expectedSuccess, expectedDeliveryCalls) {
  const calls = [];
  const signUp = new Function(
    'useCallback', 'supabase', 'createClient', 'supabaseUrl', 'supabaseAnonKey',
    'getSupabaseEmailRedirectUrl', 'buildDealerMetadata', 'sendPinEmail',
    'buildConfirmationMessage', 'buildRateLimitMessage', 'maybeTriggerWelcomeEmail', 'syncProfile', 'normalizePhone',
    `${source}\nreturn signUp;`
  )(
    fn => fn,
    { auth: { signUp: async () => ({ error: { message: 'Email rate limit exceeded' } }) } },
    (_url, _key, options) => {
      assert.equal(options.auth.persistSession, false);
      return { auth: { signInWithPassword: async () => ({ error: accountError }) } };
    },
    'https://example.test', 'test', () => 'rork-app://auth', () => ({}),
    async (...args) => { calls.push(args); return { ok: deliveryOk }; },
    () => 'PIN requested', () => 'Please wait', () => {}, () => {},
    normalizePhone,
  );
  const result = await signUp({ fullName: 'Dealer', email: ' Dealer@example.com ', password: 'test-password', accountType: 'dealer' });
  assert.equal(result.success, expectedSuccess);
  assert.equal(result.requiresEmailConfirmation, true);
  assert.equal(calls.length, expectedDeliveryCalls);
  if (calls.length) assert.deepEqual(calls[0], ['dealer@example.com', 'signup', 'Dealer', false]);
}

(async () => {
  const requests = [];
  const register = new Function('useCallback', 'normalizePhone', 'supabase',
    'getSupabaseEmailRedirectUrl', 'buildDealerMetadata', 'sendPinEmail',
    'buildConfirmationMessage', 'maybeTriggerWelcomeEmail', 'syncProfile', `${source}\nreturn signUp;`)(
    fn => fn, normalizePhone,
    { auth: { signUp: async payload => { requests.push(payload); return { data: {}, error: null }; } } },
    () => 'rork-app://auth', () => ({}), async () => ({ ok: true }),
    () => 'PIN requested', () => {}, () => {},
  );
  const base = { fullName: 'Private User', email: 'private@example.com', password: 'test-password' };
  for (const phoneNumber of [undefined, '', '   ', '12345']) {
    assert.equal((await register({ ...base, phoneNumber })).success, false);
  }
  assert.equal(requests.length, 0, 'Missing/invalid mobile numbers must not register an account');
  for (const phoneNumber of ['08012345678', '+2348012345678']) {
    assert.equal((await register({ ...base, phoneNumber })).success, true);
    assert.equal(requests.at(-1).options.data.phone_number, '+2348012345678');
  }
  console.log('Required private-user mobile validation and normalized registration metadata passed.');
  await check({ code: 'email_not_confirmed' }, true, true, 1);
  await check({ code: 'email_not_confirmed' }, false, false, 1);
  await check({ code: 'invalid_credentials' }, true, false, 0);
  await check(null, true, false, 0);
  console.log('Signup quota recovery, failed delivery, absent accounts and isolated-session checks passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
