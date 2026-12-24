import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAuthClient } from '@/lib/supabase/server';
import { appOrigin } from '@/lib/auth/origin';
import { oauthCallbackCode, safeDestination } from '@/lib/auth/rules';
import { verifiedIdentity } from '@/lib/auth/provider';
import { recoveryCookie } from '@/lib/auth/recovery';

export async function GET(request) {
  const parameters = new URL(request.url).searchParams;
  const origin = appOrigin();
  const respond = (path) => NextResponse.redirect(new URL(path, origin), {
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });
  const code = oauthCallbackCode(parameters);
  if (!code) return respond('/login?error=oauth');
  const client = await createAuthClient();
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    console.error('[auth/callback] exchangeCodeForSession failed');
    return respond('/login?error=oauth');
  }
  const jar = await cookies();
  const next = safeDestination(jar.get('focusroom-oauth-next')?.value || parameters.get('next'));
  jar.delete('focusroom-oauth-next');
  jar.delete(recoveryCookie);
  const identity = await verifiedIdentity(client.auth);
  if (identity.status === 'mfa') return respond('/mfa?next=' + encodeURIComponent(next));
  if (identity.status === 'unverified') return respond('/verify-email');
  return respond(identity.status === 'verified' ? next : '/login?error=oauth');
}
