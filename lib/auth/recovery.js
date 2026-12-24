import 'server-only';

export const recoveryCookie = 'focusroom-recovery';

async function signingKey() {
  const secret = process.env.FOCUSROOM_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('Configure FOCUSROOM_AUTH_SECRET.');
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueRecovery(claims, now = Date.now()) {
  if (!claims?.session_id || !claims.sub) throw new Error('No verified recovery session.');
  const value = [claims.sub, claims.session_id, now + 600_000].join('.');
  const signed = await crypto.subtle.sign('HMAC', await signingKey(), new TextEncoder().encode(value));
  return value + '.' + btoa(String.fromCharCode(...new Uint8Array(signed)))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function hasRecovery(proof, claims, now = Date.now()) {
  if (typeof proof !== 'string' || proof.length > 256 || !claims?.session_id) return false;
  const [user, session, expiry, signed, ...rest] = proof.split('.');
  if (rest.length || user !== claims.sub || session !== claims.session_id ||
      !/^[A-Za-z0-9_-]{43}$/.test(signed || '') || !/^\d{13}$/.test(expiry) || Number(expiry) <= now) return false;
  const signature = Uint8Array.from(atob(signed.replaceAll('-', '+').replaceAll('_', '/') + '='),
    (character) => character.charCodeAt(0));
  return crypto.subtle.verify('HMAC', await signingKey(), signature,
    new TextEncoder().encode([user, session, expiry].join('.')));
}
