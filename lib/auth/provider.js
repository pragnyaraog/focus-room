import { needsMfa } from './rules.js';

export async function verifiedIdentity(auth) {
  const result = await auth.getUser();
  const user = result.data?.user;
  if (result.error || !user) return { user: null, claims: null, status: 'anonymous' };
  if (!user.email_confirmed_at) return { user, claims: null, status: 'unverified' };
  const { data, error } = await auth.getClaims();
  if (error || data?.claims?.sub !== user.id || !['aal1', 'aal2'].includes(data.claims.aal) ||
      typeof data.claims.session_id !== 'string' || !data.claims.session_id) return { user: null, claims: null, status: 'anonymous' };
  return { user, claims: data.claims, status: needsMfa(user, data.claims) ? 'mfa' : 'verified' };
}
