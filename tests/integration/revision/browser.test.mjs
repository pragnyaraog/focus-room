import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

test('dashboard cold start, task completion, reload, undo and personal note link', { timeout: 90000 }, async () => {
  const app = 'http://127.0.0.1:3000';
  assert.equal(process.env.FOCUSROOM_GROUNDING_MOCK, 'isolated-local');
  const nonce = process.env.FOCUSROOM_GROUNDING_NONCE;
  assert.ok(nonce);
  const challenge = await fetch(app + '/__focusroom_grounding_mock', {
    headers: { 'x-focusroom-grounding-mock': nonce }, redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  assert.equal(challenge.status, 204);
  const { chromium } = createRequire(resolve(process.env.FOCUSROOM_BROWSER_TOOLS, 'package.json'))('playwright');
  const fx = openFixtures();
  let browser;
  try {
    const owner = await fx.user('Revision owner');
    const other = await fx.user('Revision outsider');
    ok(await other.client.from('notes').insert({ owner_id: other.id, title: 'Outsider only', content: 'Private text' }));
    browser = await chromium.launch();
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    const panel = page.getByRole('region', { name: 'Daily revision' });
    const task = panel.getByRole('checkbox', { name: 'Choose one topic' });
    await panel.getByText(/0 of 3 complete/).waitFor();
    assert.equal(await panel.getByText(/Outsider only/).count(), 0);
    await task.click();
    await panel.getByText(/1 of 3 complete/).waitFor();
    await page.reload();
    await panel.getByText(/1 of 3 complete/).waitFor();
    assert.equal(await task.isChecked(), true);
    await task.click();
    await panel.getByText(/0 of 3 complete/).waitFor();
    const note = ok(await owner.client.from('notes').insert({
      owner_id: owner.id, title: 'Personal optics', content: 'Reflection and refraction',
    }).select('id').single());
    await panel.getByRole('button', { name: 'Refresh revision plan' }).click();
    await panel.getByRole('link', { name: /Personal optics/ }).click();
    await page.waitForURL(app + '/notes/' + note.id);
  } finally {
    try { await browser?.close(); } finally { await fx.cleanup(); }
  }
});
