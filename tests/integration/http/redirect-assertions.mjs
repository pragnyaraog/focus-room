import assert from 'node:assert/strict';

export function assertLoginRedirect(locations, appOrigin, next) {
  assert.equal(locations.length, 1, 'Expected exactly one Location header');
  const [location] = locations;
  assert.ok(/^(?:\/(?!\/)|https?:\/\/[^/])/i.test(location) &&
    !/[\s\\,#\x00-\x1f\x7f]|%(?![a-f0-9]{2})/i.test(location), 'Malformed Location header');

  let target;
  assert.doesNotThrow(() => { target = new URL(location, appOrigin); }, 'Malformed Location URL');
  assert.equal(target.origin, appOrigin);
  assert.equal(Boolean(target.username || target.password), false, 'Redirect must omit URL credentials');
  assert.equal(target.pathname, '/login');
  assert.deepEqual(target.searchParams.getAll('next'), [next]);
  assert.equal(target.searchParams.size, 1, 'Redirect must contain only the next parameter');
}
