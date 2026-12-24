import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { get } from 'node:http';
import { test } from 'node:test';
import { assertLoginRedirect } from './redirect-assertions.mjs';

const app = 'http://127.0.0.1:3000';
const output = new URL('../../../.next-phase3-browser/', import.meta.url);

function getResponse(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = get(app + path, { headers, timeout: 5000 }, (response) => {
      const locations = response.headersDistinct.location || [];
      response.on('error', reject);
      response.on('end', () => resolve({ status: response.statusCode, locations }));
      response.resume();
    });
    request.on('error', reject);
    request.on('timeout', () => request.destroy(new Error('Local Next.js request timed out')));
  });
}

test('production Next.js serves the current build and rejects an untrusted Host', async () => {
  const buildId = (await readFile(new URL('BUILD_ID', output), 'utf8')).trim();
  assert.match(buildId, /^[a-zA-Z0-9_-]+$/);
  const config = JSON.parse(await readFile(new URL('required-server-files.json', output), 'utf8')).config;
  assert.equal(config.skipMiddlewareUrlNormalize, true, 'Rebuild using the loopback production launcher');
  const asset = await getResponse('/_next/static/' + buildId + '/_buildManifest.js');
  assert.equal(asset.status, 200, 'The running server must serve the current production build');
  const denied = await getResponse('/settings', { Host: 'untrusted.invalid' });
  assert.deepEqual(denied, { status: 400, locations: [] });
});

test('Location assertion accepts canonical absolute and relative redirects and rejects invalid values', () => {
  const next = '/settings';
  const relative = '/login?next=%2Fsettings';
  for (const location of [relative, app + relative]) {
    assertLoginRedirect([location], app, next);
  }
  for (const locations of [
    [], [relative, relative], [relative + ', ' + relative],
    ['http://localhost:3000' + relative], ['https://outside.invalid' + relative],
    ['//outside.invalid' + relative], ['http://[' + relative], ['/login?next=%ZZ'],
    [relative + '&next=%2Fdashboard'], ['/dashboard?next=%2Fsettings'],
    ['/login?next=https%3A%2F%2Foutside.invalid'],
  ]) {
    assert.throws(() => assertLoginRedirect(locations, app, next));
  }
});

test('production 307 resolves to the canonical origin for HTML and App Router requests', async () => {
  for (const path of ['/settings', '/dashboard', '/settings?security=1']) {
    const html = await getResponse(path, { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate' });
    assert.equal(html.status, 307, 'HTML navigation to ' + path);
    assertLoginRedirect(html.locations, app, path);

    const rscPath = path + (path.includes('?') ? '&' : '?') + '_rsc=redirect-regression';
    const rsc = await getResponse(rscPath, { RSC: '1' });
    assert.equal(rsc.status, 307, 'App Router request to ' + path);
    assertLoginRedirect(rsc.locations, app, path);
  }
});
