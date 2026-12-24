'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient as createIsolatedClient } from '@supabase/supabase-js';
import { createAuthClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { isUuid } from '@/lib/security/access';
import { isFreshMfa, normalizeEmail, passwordError, safeDestination } from '@/lib/auth/rules';
import { verifiedIdentity } from '@/lib/auth/provider';
import { issueRecovery, hasRecovery, recoveryCookie } from '@/lib/auth/recovery';
import { appOrigin } from '@/lib/auth/origin';

const fail = (error) => ({ error });

async function context() {
  const client = await createAuthClient();
  return { client, ...await verifiedIdentity(client.auth) };
}

async function provePassword(user, password) {
  if (!user.email || typeof password !== 'string' || !password || password.length > 1024) return false;
  const { url, anonKey } = getSupabaseConfig();
  const proof = createIsolatedClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await proof.auth.signInWithPassword({ email: user.email, password });
  if (error || !data.session) return false;
  const revoked = await proof.auth.signOut({ scope: 'local' });
  return data.user?.id === user.id && !revoked.error;
}

async function canChange(account, password) {
  if (account.status !== 'verified' || await hasRecovery((await cookies()).get(recoveryCookie)?.value, account.claims)) return false;
  if (account.user.factors?.some(({ status }) => status === 'verified')) return isFreshMfa(account.claims);
  return provePassword(account.user, password);
}

export async function changePassword(_state, form) {
  const newPassword = form.get('password');
  const error = passwordError(newPassword, form.get('confirm'));
  if (error) return fail(error);
  const account = await context();
  const current = form.get('current');
  if (!await canChange(account, current)) return fail('Confirm your current password or verify an authenticator code again.');
  const attributes = { password: newPassword };
  if (typeof current === 'string' && current) attributes.current_password = current;
  const nonce = form.get('nonce');
  if (typeof nonce === 'string' && /^\d{6}$/.test(nonce)) attributes.nonce = nonce;
  const result = await account.client.auth.updateUser(attributes);
  if (result.error) return fail('Password could not be changed. Check your current password and account requirements.');
  const revoked = await account.client.auth.signOut({ scope: 'others' });
  return revoked.error ? fail('Password changed, but other sessions could not be revoked.') : { message: 'Password changed. Other refresh sessions were revoked.' };
}

export async function requestPasswordNonce(_state, form) {
  const account = await context();
  if (!await canChange(account, form.get('current'))) return fail('Reauthenticate before requesting a password-change code.');
  const { error } = await account.client.auth.reauthenticate();
  return error ? fail('Could not send an email code. Try again later.') : { message: 'Check your inbox for a password-change code.' };
}

export async function changeEmail(_state, form) {
  const email = normalizeEmail(form.get('email'));
  if (!email) return fail('Enter a valid new email address.');
  const account = await context();
  if (!await canChange(account, form.get('current'))) return fail('Confirm your current password or verify an authenticator code again.');
  const result = await account.client.auth.updateUser({ email }, { emailRedirectTo: appOrigin() + '/auth/confirm' });
  if (result.error) return fail('The email change could not be requested.');
  return { message: 'Email change requested. Follow the confirmation instructions sent by your provider.' };
}

export async function enrollMfa(_state, form) {
  const account = await context();
  if (account.status !== 'verified' || await hasRecovery((await cookies()).get(recoveryCookie)?.value, account.claims)) {
    return fail('Sign in normally and complete MFA first.');
  }
  if (account.claims.aal === 'aal2' ? !isFreshMfa(account.claims) : !await provePassword(account.user, form.get('current'))) {
    // An OAuth-only account may enroll after a recent interactive provider login.
    const now = Date.now() / 1000;
    if (account.claims.aal === 'aal2' || !account.claims.amr?.some(({ method, timestamp }) =>
        method === 'oauth' && timestamp <= now && now - timestamp <= 300)) {
      return fail('Reauthenticate before adding an authenticator.');
    }
  }
  const { data, error } = await account.client.auth.mfa.enroll({ factorType: 'totp' });
  if (error || !data?.totp) return fail('Could not enroll an authenticator.');
  const qr = data.totp.qr_code;
  if (typeof qr !== 'string' || !qr.startsWith('data:image/svg+xml;')) return fail('Authenticator QR code unavailable.');
  return { factorId: data.id, qr };
}

export async function verifyMfa(_state, form) {
  const factorId = form.get('factor');
  const code = form.get('code');
  if (!isUuid(factorId) || typeof code !== 'string' || !/^\d{6}$/.test(code)) return fail('Enter a six-digit authenticator code.');
  const account = await context();
  if (!['mfa', 'verified'].includes(account.status)) return fail('Sign in before verifying a code.');
  const jar = await cookies();
  const recovering = await hasRecovery(jar.get(recoveryCookie)?.value, account.claims);
  const { data, error } = await account.client.auth.mfa.challengeAndVerify({ factorId, code });
  if (error || !data) return fail('The code is invalid or expired. Try the current code.');
  const identity = await verifiedIdentity(account.client.auth);
  if (identity.status !== 'verified' || identity.claims.aal !== 'aal2') return fail('Could not verify this MFA session.');
  if (recovering && identity.user.id === account.user.id) {
    // Preserve the original expiration even if the provider rotates the session identifier.
    const expiry = Number(jar.get(recoveryCookie).value.split('.')[2]);
    jar.set(recoveryCookie, await issueRecovery(identity.claims, expiry - 600_000), {
      path: '/', httpOnly: true, sameSite: 'lax', secure: appOrigin().startsWith('https:'),
      maxAge: Math.max(0, Math.floor((expiry - Date.now()) / 1000)),
    });
    redirect('/reset-password');
  }
  redirect(safeDestination(form.get('next')));
}

export async function removeMfa(_state, form) {
  const id = form.get('factor');
  if (!isUuid(id)) return fail('Choose an authenticator.');
  const account = await context();
  if (account.status !== 'verified' || await hasRecovery((await cookies()).get(recoveryCookie)?.value, account.claims)) {
    return fail('Sign in normally and complete MFA first.');
  }
  const factor = account.user.factors?.find(({ id: factorId }) => factorId === id);
  if (!factor || (factor.status === 'verified' && !isFreshMfa(account.claims))) {
    return fail('Verify an authenticator code again before removing a verified factor.');
  }
  const { error } = await account.client.auth.mfa.unenroll({ factorId: id });
  if (error) return fail('Authenticator could not be removed.');
  redirect('/settings?security=updated');
}

export async function endSessions(scope, _state, form) {
  if (!['others', 'global'].includes(scope)) return fail('Invalid sign-out scope.');
  const client = await createAuthClient();
  const account = { client, ...await verifiedIdentity(client.auth) };
  if (!await canChange(account, form?.get('current'))) return fail('Reauthenticate before revoking sessions.');
  const { error } = await client.auth.signOut({ scope });
  if (error) return fail('Sign-out could not be completed.');
  if (scope === 'others') return { message: 'Other refresh sessions were revoked. Issued access tokens expire normally.' };
  const jar = await cookies();
  jar.delete(recoveryCookie);
  jar.delete('focusroom-oauth-next');
  redirect('/login?notice=signed-out');
}
