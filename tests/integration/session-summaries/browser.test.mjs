import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

test('mocked room recap persists on dashboard and becomes unavailable after removal', { timeout: 90000 }, async () => {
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
    const owner = await fx.user('Summary host');
    const member = await fx.user('Summary member');
    const room = await fx.room(owner, true);
    assert.equal(ok(await fx.admit(member, room, room.code)).status, 'admitted');
    browser = await chromium.launch();
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(member.email);
    await page.getByLabel('Password', { exact: true }).fill(member.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto(app + '/study-rooms/' + room.id);
    await page.getByText('Connected', { exact: true }).waitFor();
    const panel = page.getByRole('region', { name: 'Session summaries' });
    const click = name => panel.getByRole('button', { name, exact: true }).click();
    await click('Session summaries');
    const generate = panel.getByRole('button', { name: 'Generate and save' });
    for (let i = 0; i < 10 && !await generate.isVisible(); i++) {
      await page.waitForTimeout(300);
      await click('Refresh sessions');
    }
    await generate.waitFor();
    const messages = ['Series circuits have one current path.', 'Resolved: the current is constant.',
      'Open: check the voltage drop.', 'How do parallel circuits differ?'];
    for (const content of messages) ok(await owner.client.from('room_messages').insert({
      room_id: room.id, sender_id: owner.id, type: 'text', content,
    }));
    await generate.click();
    for (const text of messages) await panel.getByText(text, { exact: true }).waitFor();
    await panel.getByText('Suggested revision tasks').waitFor();
    await page.goto(app + '/dashboard');
    await click('Session summaries');
    await click('View saved summary');
    await panel.getByText(messages[0], { exact: true }).waitFor();
    ok(await owner.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: member.id }));
    await click('View saved summary');
    await panel.getByRole('alert').waitFor();
    assert.equal(await panel.locator('blockquote').count(), 0);
    await click('Retry');
    await panel.getByText('No eligible room sessions yet.').waitFor();
  } finally {
    try { await browser?.close(); } finally { await fx.cleanup(); }
  }
});
