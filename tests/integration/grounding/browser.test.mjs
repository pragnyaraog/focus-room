import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { passage, publishFixture } from '../../fixtures/grounding/documents.mjs';

test('mocked provider citations display, reload, regenerate and hide revoked sources', { timeout: 90000 }, async () => {
  assert.equal(process.env.FOCUSROOM_GROUNDING_MOCK, 'isolated-local');
  const challenge = process.env.FOCUSROOM_GROUNDING_NONCE;
  assert.ok(challenge, 'Set the same isolated mock challenge in both terminals.');
  const probe = await fetch('http://127.0.0.1:3000/__focusroom_grounding_mock', {
    headers: { 'x-focusroom-grounding-mock': challenge }, redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  assert.equal(probe.status, 204, 'Production test server must attest to the no-network Gemini mock before asking.');
  const directory = process.env.FOCUSROOM_BROWSER_TOOLS;
  assert.ok(directory, 'Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright directory.');
  const { chromium } = createRequire(resolve(directory, 'package.json'))('playwright');
  const fx = openFixtures();
  const stored = [];
  let browser;
  try {
    const owner = await fx.user('Synthetic Browser Reader');
    const source = await publishFixture(fx, owner, stored);
    const session = ok(await owner.client.from('doubt_sessions').insert({
      user_id: owner.id, title: 'Synthetic grounding thread',
    }).select('id').single());

    browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:3000/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('http://127.0.0.1:3000/doubt-solver/' + session.id);
    await page.getByText('Synthetic grounding thread', { exact: true }).first().waitFor();
    await page.getByPlaceholder('Ask a question or paste your doubt...').fill('How long does Alder charge?');
    await page.getByRole('button', { name: 'Send query', exact: true }).click();

    const marker = () => page.getByRole('button', { name: 'Show source 1', exact: true });
    async function showSource() {
      await marker().click();
      await page.getByRole('heading', { name: source.title, exact: true }).waitFor();
      await page.getByText('Page 1', { exact: true }).waitFor();
      await page.locator('blockquote').getByText(passage, { exact: true }).waitFor();
    }
    await page.getByText('Document evidence', { exact: true }).waitFor();
    await showSource();

    const saved = async () => ok(await owner.client.from('doubt_messages').select('id,answer_revision,reply_to_id,citation_count')
      .eq('session_id', session.id).eq('sender', 'ai').single());
    const first = await saved();
    assert.equal(first.citation_count, 1);
    await page.reload();
    await showSource();
    const regenerate = page.getByRole('button', { name: 'Regenerate AI response', exact: true });
    await regenerate.hover();
    await regenerate.click();
    await page.getByRole('heading', { name: source.title, exact: true }).waitFor({ state: 'hidden' });
    await showSource();
    const second = await saved();
    assert.equal(second.id, first.id);
    assert.equal(second.reply_to_id, first.reply_to_id);
    assert.notEqual(second.answer_revision, first.answer_revision);

    ok(await source.bucket.remove([source.key]));
    await page.reload();
    await marker().click();
    await page.getByText('Source no longer available', { exact: true }).waitFor();
    assert.equal(await page.getByRole('heading', { name: source.title, exact: true }).count(), 0);
    assert.equal(await page.locator('blockquote').count(), 0);
  } finally {
    try {
      await browser?.close();
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
