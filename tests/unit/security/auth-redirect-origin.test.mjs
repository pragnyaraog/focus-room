import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { NextRequest } from 'next/server.js';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'server-only') return next('data:text/javascript,export {}', context);
    if (specifier === 'next/server') return next('next/server.js', context);
    if (specifier.startsWith('@/')) {
      return next(new URL('../../../' + specifier.slice(1) + '.js', import.meta.url).href, context);
    }
    return next(specifier, context);
  },
});

const { middleware } = await import('../../../middleware.js');
process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'local-anonymous-test-key';

test('protected HTML navigation returns a canonical 307 even when Next sees localhost', async () => {
  process.env.FOCUSROOM_APP_ORIGIN = 'http://127.0.0.1:3000';
  for (const path of ['/settings', '/dashboard', '/settings?security=1']) {
    const request = new NextRequest('http://localhost:3000' + path, {
      headers: { host: '127.0.0.1:3000', accept: 'text/html', 'sec-fetch-mode': 'navigate' },
    });
    assert.equal(request.nextUrl.hostname, 'localhost');
    const response = await middleware(request);
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'),
      'http://127.0.0.1:3000/login?next=' + encodeURIComponent(path));
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
  }
});

test('deployment redirects use the configured HTTPS origin, ignoring forged forwarded host headers', async () => {
  process.env.FOCUSROOM_APP_ORIGIN = 'https://focusroom.example.vercel.app';
  const request = new NextRequest('http://localhost:3000/settings?next=https://external.invalid', {
    headers: { host: 'focusroom.example.vercel.app', 'x-forwarded-host': 'external.invalid' },
  });
  const response = await middleware(request);
  const target = new URL(response.headers.get('location'));
  assert.equal(response.status, 307);
  assert.equal(target.origin, process.env.FOCUSROOM_APP_ORIGIN);
  assert.equal(target.pathname, '/login');
  assert.equal(new URL(target.searchParams.get('next'), target.origin).origin, target.origin);
});

test('an untrusted Host cannot induce an auth redirect or be rescued by a forwarded Host', async () => {
  process.env.FOCUSROOM_APP_ORIGIN = 'https://focusroom.example.vercel.app';
  for (const path of ['/dashboard', '/login', '/mfa', '/reset-password', '/auth/callback']) {
    const request = new NextRequest('http://localhost:3000' + path, {
      headers: { host: 'external.invalid', 'x-forwarded-host': 'focusroom.example.vercel.app' },
    });
    const response = await middleware(request);
    assert.equal(response.status, 400);
    assert.equal(response.headers.has('location'), false);
  }
});
