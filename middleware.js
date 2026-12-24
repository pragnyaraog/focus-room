import { fetchWithTimeout } from './lib/supabase/fetch-helper.js';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { protectedApi, protectedPage, safeDestination } from '@/lib/auth/rules';
import { appOrigin } from '@/lib/auth/origin';
import { recoveryCookie } from '@/lib/auth/recovery';
import { protectedIdentity, protectionFailure } from '@/lib/auth/protected';

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const api = protectedApi(pathname);
  const page = protectedPage(pathname);
  const authRoute = pathname.startsWith('/auth/') ||
    ['/login', '/signup', '/mfa', '/reset-password', '/verify-email', '/forgot-password', '/callback'].includes(pathname);

  // Next's middleware URL can use the server's internal hostname.
  const origin = api || page || authRoute ? appOrigin() : null;
  if (origin && request.headers.get('host')?.toLowerCase() !== new URL(origin).host) {
    return NextResponse.json({ error: 'invalid_host' }, {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  if (!api && !page) {
    const response = NextResponse.next();
    if (authRoute) {
      response.headers.set('Cache-Control', 'private, no-store');
      response.headers.set('Referrer-Policy', 'no-referrer');
    }
    return response;
  }

  const { url, anonKey } = getSupabaseConfig();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anonKey, {
    global: { fetch: (input, init) => fetchWithTimeout(input, { ...init, cache: 'no-store' }) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers = {}) {
        for (const { name, value } of updates) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
      },
    },
  });
  const { status } = await protectedIdentity(supabase.auth, request.cookies.get(recoveryCookie)?.value);
  const failure = protectionFailure(status);
  if (failure) {
    let denied;
    if (api || request.method !== 'GET') {
      denied = NextResponse.json({ error: failure.code }, { status: failure.status });
    } else {
      const target = new URL(failure.path, origin);
      if (status !== 'recovery') target.searchParams.set('next', safeDestination(pathname + search));
      denied = NextResponse.redirect(target);
    }
    for (const cookie of response.cookies.getAll()) denied.cookies.set(cookie);
    for (const header of ['Expires', 'Pragma']) {
      if (response.headers.has(header)) denied.headers.set(header, response.headers.get(header));
    }
    response = denied;
  }
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
