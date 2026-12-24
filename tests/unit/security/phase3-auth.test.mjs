import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import {
  isFreshMfa, needsMfa, normalizeEmail, oauthCallbackCode, passwordError, protectedApi, protectedPage, safeDestination,
} from '../../../lib/auth/rules.js';
import { verifiedIdentity } from '../../../lib/auth/provider.js';

registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === 'server-only' ? 'data:text/javascript,export {}' : specifier, context);
  },
});
const { issueRecovery, hasRecovery } = await import('../../../lib/auth/recovery.js');
const now = 1_800_000_000_000;
const user = { id: 'viewer', email_confirmed_at: '2026-12-09', factors: [] };
const claims = { sub: user.id, aal: 'aal1', session_id: 'original-session' };

test('auth validation is shared and limits password bytes rather than just characters', () => {
  assert.equal(normalizeEmail(' Person@Example.test '), 'person@example.test');
  assert.equal(normalizeEmail('person@example.test\r\nX'), null);
  assert.ok(passwordError('short', 'short'));
  assert.ok(passwordError('🙂'.repeat(20), '🙂'.repeat(20)));
  assert.ok(passwordError('correct horse battery', 'mismatch'));
  assert.equal(passwordError('correct horse battery', 'correct horse battery'), null);
});

test('login and OAuth destinations allow only reviewed internal protected routes', () => {
  for (const dest of ['//evil.test', '/\\evil.test', '/%2Fevil.test', 'https://evil.test', '/settings/../login', '/dashboard\n', '/auth/callback', '/reset-password']) {
    assert.equal(safeDestination(dest), '/dashboard');
  }
  assert.equal(safeDestination('/study-rooms/abc?tab=chat'), '/study-rooms/abc?tab=chat');
  assert.equal(protectedPage('/settings/account'), true);
  assert.equal(protectedPage('/settings-elsewhere'), false);
  assert.equal(protectedApi('/api/room-ai'), true);
  assert.equal(protectedApi('/api/webhooks/supabase'), false);
});

test('OAuth callback rejects provider failures, duplicate codes and malformed input', () => {
  for (const input of ['', 'error=access_denied&code=fake', 'code=first&code=second', 'code=%20', 'code=%2F%2Fevil']) {
    assert.equal(oauthCallbackCode(new URLSearchParams(input)), null);
  }
  assert.equal(oauthCallbackCode(new URLSearchParams('code=provider-code_123')), 'provider-code_123');
});

test('verified identity rejects unverified email, invalid claims and claims for another user', async () => {
  const check = (candidate, token = claims) => verifiedIdentity({
    getUser: async () => ({ data: { user: candidate } }),
    getClaims: async () => ({ data: { claims: token } }),
  });
  assert.equal((await check(null)).status, 'anonymous');
  assert.equal((await check({ ...user, email_confirmed_at: null })).status, 'unverified');
  assert.equal((await check(user, { ...claims, sub: 'unrelated' })).status, 'anonymous');
  assert.equal((await check(user)).status, 'verified');
  const enrolled = { ...user, factors: [{ status: 'verified' }] };
  assert.equal((await check(enrolled)).status, 'mfa');
  assert.equal((await check(enrolled, { ...claims, aal: 'aal2' })).status, 'verified');
});

test('pending factors do not block enrollment and sensitive actions require fresh TOTP', () => {
  assert.equal(needsMfa({ factors: [{ status: 'unverified' }] }, claims), false);
  assert.equal(isFreshMfa({ aal: 'aal2', amr: [{ method: 'totp', timestamp: 900 }] }, 1000), true);
  assert.equal(isFreshMfa({ aal: 'aal2', amr: [{ method: 'totp', timestamp: 600 }] }, 1000), false);
  assert.equal(isFreshMfa({ aal: 'aal2', amr: [{ method: 'password', timestamp: 900 }] }, 1000), false);
});

test('recovery proof rejects normal sessions, tampering, expiration and cross-account use', async () => {
  const prev = process.env.FOCUSROOM_AUTH_SECRET;
  process.env.FOCUSROOM_AUTH_SECRET = 'test only deterministic signing material';
  try {
    const proof = await issueRecovery(claims, now);
    assert.equal(await hasRecovery(undefined, claims, now), false);
    assert.equal(await hasRecovery(proof, claims, now), true);
    assert.equal(await hasRecovery(proof, { ...claims, session_id: 'new-session' }, now), false);
    assert.equal(await hasRecovery(proof, { ...claims, sub: 'unrelated' }, now), false);
    assert.equal(await hasRecovery(proof + 'x', claims, now), false);
    assert.equal(await hasRecovery(proof, claims, now + 600000), false);
  } finally {
    if (prev === undefined) delete process.env.FOCUSROOM_AUTH_SECRET;
    else process.env.FOCUSROOM_AUTH_SECRET = prev;
  }
});

test('shared application protection redirects a recovery cookie and denies data access while preserving MFA priority', async () => {
  const { protectedIdentity, protectionFailure } = await import('../../../lib/auth/protected.js');
  const previous = process.env.FOCUSROOM_AUTH_SECRET;
  process.env.FOCUSROOM_AUTH_SECRET = 'test only deterministic signing material';
  const auth = (candidate, token = claims) => ({
    getUser: async () => ({ data: { user: candidate } }),
    getClaims: async () => ({ data: { claims: token } }),
  });
  try {
    const proof = await issueRecovery(claims);
    assert.equal(protectionFailure((await protectedIdentity(auth(user, { ...claims, session_id: 'new' }), proof)).status), undefined);
    assert.equal(protectionFailure((await protectedIdentity(auth(user), await issueRecovery(claims, Date.now() - 700_000))).status), undefined);
    assert.deepEqual(protectionFailure((await protectedIdentity(auth(user), proof)).status), {
      path: '/reset-password', status: 403, code: 'recovery_required',
    });
    const enrolled = { ...user, factors: [{ status: 'verified' }] };
    assert.equal(protectionFailure((await protectedIdentity(auth(enrolled), proof)).status).path, '/mfa');
    assert.equal(protectionFailure((await protectedIdentity(auth(enrolled, { ...claims, aal: 'aal2' }), proof)).status).path, '/reset-password');
  } finally {
    if (previous === undefined) delete process.env.FOCUSROOM_AUTH_SECRET;
    else process.env.FOCUSROOM_AUTH_SECRET = previous;
  }
});

test('AAL migration preserves existing RLS and gates browser-facing definer RPCs', () => {
  const read = (name) => readFileSync(new URL('../../../supabase/migrations/' + name, import.meta.url), 'utf8');
  const sql = read('20261209000100_auth_assurance.sql');
  assert.match(sql, /auth\.mfa_factors/);
  assert.match(sql, /as restrictive for all to authenticated/);
  for (const rpc of ['get_my_focusroom_profile', 'get_focusroom_invite_code', 'manage_focusroom',
    'send_focusroom_match_message', 'finish_focusroom_session', 'edit_shared_focusroom_note', 'respond_focusroom_follow']) {
    assert.match(sql, new RegExp('alter function public\\.' + rpc + '\\([^;]+set schema focusroom_security|alter function public\\.' + rpc + '\\(\\) set schema focusroom_security'));
  }
  assert.doesNotMatch(sql, /disable row level security|drop policy/);
  assert.match(read('managed/20261209000150_auth_assurance_storage.sql'), /as restrictive for all to authenticated/);
});
