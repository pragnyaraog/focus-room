'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { createAuthClient } from '@/lib/supabase/server';
import { appOrigin } from '@/lib/auth/origin';
import { normalizeEmail, passwordError, safeDestination } from '@/lib/auth/rules';
import { verifiedIdentity } from '@/lib/auth/provider';
import { hasRecovery, issueRecovery, recoveryCookie } from '@/lib/auth/recovery';

const failed = (error) => ({ error });
const mailboxNotice = { message: 'If this address can receive the requested email, check its inbox.', retryAfter: 60 };
const throttled = (error) => error?.status === 429 || error?.code === 'over_email_send_rate_limit';
const formPassword = (form) => form.get('password');
const validToken = (token) => typeof token === 'string' && /^[a-zA-Z0-9_-]{16,512}$/.test(token);

export async function signUp(_previous, form) {
  const email = normalizeEmail(form.get('email'));
  const error = passwordError(formPassword(form), form.get('confirm'));
  if (!email || error) return failed(error || 'Enter a valid email address.');
  const client = await createAuthClient();
  const result = await client.auth.signUp({
    email, password: formPassword(form),
    options: { emailRedirectTo: appOrigin() + '/auth/confirm' },
  });
  if (result.data?.session) {
    await client.auth.signOut({ scope: 'local' });
    return failed('Registration requires email confirmation. Contact support.');
  }
  if (throttled(result.error)) return failed('Too many requests. Wait before trying again.');
  if (result.error && !['user_already_exists', 'email_exists'].includes(result.error.code)) {
    return failed('Registration is unavailable. Check your details or try again later.');
  }
  redirect('/verify-email');
}

export async function signIn(_previous, form) {
  const email = normalizeEmail(form.get('email'));
  const password = formPassword(form);
  if (!email || typeof password !== 'string' || !password || password.length > 1024) {
    return failed('Enter your email address and password.');
  }
  const client = await createAuthClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  const next = safeDestination(form.get('next'));
  if (error?.code === 'email_not_confirmed') redirect('/verify-email');
  if (error) return failed(throttled(error) ? 'Too many attempts. Try again later.' : 'Could not sign in with those credentials.');
  const jar = await cookies();
  jar.delete(recoveryCookie);
  const identity = await verifiedIdentity(client.auth);
  if (identity.status === 'mfa') redirect('/mfa?next=' + encodeURIComponent(next));
  if (identity.status === 'unverified') redirect('/verify-email');
  if (identity.status !== 'verified') return failed('Sign-in could not be verified. Try again.');
  redirect(next);
}

export async function sendAccountEmail(kind, _previous, form) {
  const email = normalizeEmail(form.get('email'));
  if (!email) return failed('Enter a valid email address.');
  if (!['recovery', 'signup'].includes(kind)) return failed('Unsupported request.');
  const jar = await cookies();
  const stamp = 'focusroom-email-' + kind;
  if (jar.has(stamp)) return { error: 'Wait before requesting another email.', retryAfter: 60 };
  const origin = appOrigin();
  const client = await createAuthClient();
  if (kind === 'recovery' && (process.env.FOCUSROOM_AUTH_SECRET?.length ?? 0) < 32) {
    return failed('Password recovery is temporarily unavailable.');
  }
  if (kind === 'recovery')
    await client.auth.resetPasswordForEmail(email, { redirectTo: origin + '/auth/confirm' });
  else await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: origin + '/auth/confirm' } });
  jar.set(stamp, '1', { httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'), maxAge: 60, path: '/' });
  return mailboxNotice;
}

export async function startGoogle(form) {
  const origin = appOrigin();
  const callback = new URL('/auth/callback', origin);
  (await cookies()).set('focusroom-oauth-next', safeDestination(form.get('next')), {
    path: '/', httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'), maxAge: 600,
  });
  const client = await createAuthClient();
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: callback.href, skipBrowserRedirect: true },
  });
  if (error || !data?.url) redirect('/login?error=oauth');
  const authorization = new URL(data.url);
  if (authorization.origin !== new URL(getSupabaseConfig().url).origin ||
      authorization.pathname !== '/auth/v1/authorize') redirect('/login?error=oauth');
  redirect(authorization.href);
}

export async function confirmEmail(token, type, _previous, _form) {
  if (!validToken(token) || !['recovery', 'email', 'signup', 'email_change'].includes(type)) {
    return failed('This link is invalid. Request a new email.');
  }
  const origin = appOrigin();
  // Validate recovery configuration before consuming a single-use link.
  if (type === 'recovery' && (process.env.FOCUSROOM_AUTH_SECRET?.length ?? 0) < 32) {
    return failed('Password recovery is temporarily unavailable.');
  }
  const client = await createAuthClient();
  const { error } = await client.auth.verifyOtp({ token_hash: token, type });
  if (error) return failed('This link has expired, is invalid, or was already used. Request a new email.');
  const jar = await cookies();
  jar.delete(recoveryCookie);
  const identity = await verifiedIdentity(client.auth);
  if (type === 'recovery') {
    if (!identity.claims) return failed('Recovery could not be verified. Request a new email.');
    jar.set(recoveryCookie, await issueRecovery(identity.claims), {
      httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'), maxAge: 600, path: '/',
    });
    redirect(identity.status === 'mfa' ? '/mfa?flow=recovery' : '/reset-password');
  }
  if (identity.status === 'mfa') redirect('/mfa');
  if (identity.status !== 'verified') redirect('/login?confirmed=1');
  redirect('/dashboard');
}

export async function resetPassword(_previous, form) {
  const error = passwordError(formPassword(form), form.get('confirm'));
  if (error) return failed(error);
  const client = await createAuthClient();
  const identity = await verifiedIdentity(client.auth);
  const jar = await cookies();
  if (identity.status !== 'verified' || !await hasRecovery(jar.get(recoveryCookie)?.value, identity.claims)) {
    return failed('A valid recovery link and any required MFA verification are needed.');
  }
  const update = await client.auth.updateUser({ password: formPassword(form) });
  if (update.error) return failed('Password was not changed. Request a fresh link or choose another password.');
  jar.delete(recoveryCookie);
  const revoked = await client.auth.signOut({ scope: 'global' });
  if (revoked.error) return failed('Password changed, but session revocation failed. Sign in and review your sessions.');
  redirect('/login?reset=1');
}
