import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import { test } from 'node:test';
import { totp } from './totp-fixture.mjs';
import { createClient } from '@supabase/supabase-js';

if (process.env.FOCUSROOM_DB_TEST_AUTHORIZATION !== 'isolated-local-fixtures-only') {
  throw new Error('Explicit disposable local authorization is required.');
}
const stage = process.env.FOCUSROOM_STAGE_DIR;
if (!stage) throw new Error('Set FOCUSROOM_STAGE_DIR to the running local project.');
let status;
try {
  status = parseEnv(execFileSync('supabase', ['status', '--workdir', stage, '-o', 'env'], {
    encoding: 'utf8', env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'ignore'],
  }));
} catch {
  throw new Error('Cannot read the local Supabase status. Run from a terminal with access to the local Docker socket.');
}
const reported = new URL(status.API_URL || status.SUPABASE_URL || status.PROJECT_URL);
assert.ok(['127.0.0.1', 'localhost'].includes(reported.hostname) && reported.port === '54321' && reported.protocol === 'http:');
const key = status.ANON_KEY || status.PUBLISHABLE_KEY;
assert.ok(key, 'Expected a local publishable key');
const client = () => createClient('http://127.0.0.1:54321', key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
});
const address = () => `phase3-${randomUUID()}@example.test`;
const password = () => 'Test only ' + randomUUID();
function ok(result) {
  assert.equal(result.error?.code || (result.error ? 'provider_error' : null), null);
  return result.data;
}

async function mailToken(email, type) {
  const search = new URL('http://127.0.0.1:54324/api/v1/search');
  search.searchParams.set('query', 'to:' + email);
  for (let attempt = 0; attempt < 40; attempt++) {
    const response = await fetch(search, { signal: AbortSignal.timeout(3000) });
    assert.ok(response.ok, 'Mailpit search unavailable');
    const { messages } = await response.json();
    for (const message of messages || []) {
      const detail = await fetch('http://127.0.0.1:54324/api/v1/message/' + encodeURIComponent(message.ID),
        { signal: AbortSignal.timeout(3000) });
      if (!detail.ok) continue;
      const { HTML, Text } = await detail.json();
      const content = HTML || Text || '';
      const token = content.match(/token_hash=([a-zA-Z0-9_-]+)/)?.[1];
      if (token && new RegExp(`type=${type}\\b`).test(content)) return token;
    }
    await delay(300);
  }
  throw new Error('No token-hash email found in Mailpit. Check the local templates.');
}

async function register(api) {
  const email = address();
  const secret = password();
  const data = ok(await api.auth.signUp({ email, password: secret }));
  assert.equal(data.session, null, 'Enable local email confirmations');
  return { email, secret };
}
async function confirm(api, email) {
  const token_hash = await mailToken(email, 'email');
  ok(await api.auth.verifyOtp({ token_hash, type: 'email' }));
  assert.ok((await api.auth.verifyOtp({ token_hash, type: 'email' })).error, 'Verification link was reusable');
}

test('Mailpit registration verifies a real account and rejects an unverified or invalid login', async () => {
  const api = client();
  const { email, secret } = await register(api);
  assert.equal((await api.auth.signInWithPassword({ email, password: secret })).error?.code, 'email_not_confirmed');
  await confirm(api, email);
  assert.ok((await api.auth.signInWithPassword({ email, password: password() })).error);
  const signedIn = ok(await api.auth.signInWithPassword({ email, password: secret }));
  assert.equal(ok(await api.auth.getUser()).user.id, signedIn.user.id);
  ok(await api.auth.signOut({ scope: 'global' }));
});

test('real recovery rejects invalid and reused links and revokes refresh sessions globally', async () => {
  const api = client();
  const { email, secret } = await register(api);
  await confirm(api, email);
  const remote = client();
  const remoteSession = ok(await remote.auth.signInWithPassword({ email, password: secret })).session;
  const recovering = client();
  assert.ok((await recovering.auth.verifyOtp({ token_hash: 'invalid-synthetic-token', type: 'recovery' })).error);
  ok(await recovering.auth.resetPasswordForEmail(email));
  const token_hash = await mailToken(email, 'recovery');
  const reset = await recovering.auth.verifyOtp({ token_hash, type: 'recovery' });
  const recovery = ok(reset);
  assert.ok(recovery.session);
  assert.ok((await client().auth.verifyOtp({ token_hash, type: 'recovery' })).error);
  const changed = password();
  ok(await recovering.auth.updateUser({ password: changed }));
  ok(await recovering.auth.signOut({ scope: 'global' }));
  assert.ok((await client().auth.refreshSession({ refresh_token: remoteSession.refresh_token })).error);
  assert.ok((await client().auth.signInWithPassword({ email, password: secret })).error);
  const check = client();
  ok(await check.auth.signInWithPassword({ email, password: changed }));
  ok(await check.auth.signOut({ scope: 'local' }));
});

test('native TOTP gates a real AAL1 session at the Data API, RPC and Storage boundaries', async () => {
  const api = client();
  const { email, secret } = await register(api);
  await confirm(api, email);
  const owner = ok(await api.auth.getUser()).user;
  const note = ok(await api.from('notes').insert({ owner_id: owner.id, title: 'Synthetic private note' }).select('id').single());
  const factor = ok(await api.auth.mfa.enroll({ factorType: 'totp' }));
  const code = totp(factor.totp.secret);
  ok(await api.auth.mfa.challengeAndVerify({ factorId: factor.id, code }));
  const lower = client();
  ok(await lower.auth.signInWithPassword({ email, password: secret }));
  assert.equal(ok(await lower.auth.getClaims()).claims.aal, 'aal1');
  assert.deepEqual(ok(await lower.from('notes').select('id').eq('id', note.id)), []);
  assert.ok((await lower.rpc('get_my_focusroom_profile')).error);
  assert.ok((await lower.storage.from('documents').upload(owner.id + '/blocked.txt', new Blob(['test'], { type: 'text/plain' }))).error);
  const nextCode = totp(factor.totp.secret);
  const invalid = nextCode.slice(0, 5) + ((Number(nextCode[5]) + 1) % 10);
  assert.ok((await lower.auth.mfa.challengeAndVerify({ factorId: factor.id, code: invalid })).error);
  // Auth providers can reject an already consumed TOTP interval. Wait for the next code.
  const remaining = 30000 - Date.now() % 30000;
  await delay(remaining + 200);
  ok(await lower.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));
  assert.equal(ok(await lower.auth.getClaims()).claims.aal, 'aal2');
  assert.deepEqual(ok(await lower.from('notes').select('id').eq('id', note.id)), [note]);
  ok(await lower.rpc('get_my_focusroom_profile'));
  ok(await lower.storage.from('documents').upload(owner.id + '/allowed.txt', new Blob(['test'], { type: 'text/plain' })));
  const stranger = client();
  const unrelated = await register(stranger);
  await confirm(stranger, unrelated.email);
  assert.deepEqual(ok(await stranger.from('notes').select('id').eq('id', note.id)), []);
  ok(await lower.auth.mfa.unenroll({ factorId: factor.id }));
  ok(await lower.auth.signOut({ scope: 'global' }));
  ok(await stranger.auth.signOut({ scope: 'local' }));
});

test('provider logout scopes retain only the intended refresh sessions', async () => {
  const primary = client();
  const { email, secret } = await register(primary);
  await confirm(primary, email);
  const remote = client();
  const remoteSession = ok(await remote.auth.signInWithPassword({ email, password: secret })).session;
  ok(await primary.auth.signOut({ scope: 'others' }));
  assert.ok((await client().auth.refreshSession({ refresh_token: remoteSession.refresh_token })).error);
  const current = ok(await primary.auth.refreshSession()).session;
  const remaining = client();
  const remainingSession = ok(await remaining.auth.signInWithPassword({ email, password: secret })).session;
  ok(await primary.auth.signOut({ scope: 'local' }));
  assert.ok((await client().auth.refreshSession({ refresh_token: current.refresh_token })).error);
  const stillActive = client();
  ok(await stillActive.auth.refreshSession({ refresh_token: remainingSession.refresh_token }));
  ok(await stillActive.auth.signOut({ scope: 'global' }));
});
