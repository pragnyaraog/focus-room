import { hasRecovery } from './recovery.js';
import { verifiedIdentity } from './provider.js';

export async function protectedIdentity(auth, proof) {
  const identity = await verifiedIdentity(auth);
  if (identity.status === 'verified' && proof && await hasRecovery(proof, identity.claims)) {
    return { ...identity, status: 'recovery' };
  }
  return identity;
}

export function protectionFailure(status) {
  return {
    anonymous: { path: '/login', status: 401, code: 'authentication_required' },
    unverified: { path: '/verify-email', status: 403, code: 'unverified' },
    mfa: { path: '/mfa', status: 403, code: 'mfa' },
    recovery: { path: '/reset-password', status: 403, code: 'recovery_required' },
  }[status];
}
