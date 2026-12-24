import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { appOrigin } from '@/lib/auth/origin';
import { recoveryCookie } from '@/lib/auth/recovery';
import { isSameOriginSignOut } from '@/lib/auth/signout-request';
import { createAuthClient } from '@/lib/supabase/server';

export async function POST(request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!isSameOriginSignOut(request.headers, appOrigin())) {
    return NextResponse.json({ error: 'invalid_origin' }, { status: 403, headers });
  }

  try {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (!error) {
      const jar = await cookies();
      jar.delete(recoveryCookie);
      jar.delete('focusroom-oauth-next');
      return new NextResponse(null, { status: 204, headers });
    }
  } catch {
    // The browser receives the same failure state as a provider error.
  }

  return NextResponse.json({ error: 'signout_unavailable' }, { status: 503, headers });
}
