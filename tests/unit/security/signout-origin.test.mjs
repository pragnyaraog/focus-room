import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSameOriginSignOut } from '../../../lib/auth/signout-request.js';

const origin = 'http://127.0.0.1:3000';

test('logout accepts the configured Origin with same-origin or unavailable fetch metadata', () => {
  assert.equal(isSameOriginSignOut(new Headers({ origin, 'sec-fetch-site': 'same-origin' }), origin), true);
  assert.equal(isSameOriginSignOut(new Headers({ origin }), origin), true);
});

test('logout rejects missing, opaque, and mismatched origins even with same-origin metadata', () => {
  for (const value of [null, 'null', 'http://localhost:3000', 'https://example.invalid', origin + '/']) {
    const headers = new Headers({ 'sec-fetch-site': 'same-origin' });
    if (value !== null) headers.set('origin', value);
    assert.equal(isSameOriginSignOut(headers, origin), false);
  }
});

test('logout rejects cross-site and same-site cross-origin fetch metadata', () => {
  for (const site of ['cross-site', 'same-site', 'none']) {
    assert.equal(isSameOriginSignOut(new Headers({ origin, 'sec-fetch-site': site }), origin), false);
  }
});
