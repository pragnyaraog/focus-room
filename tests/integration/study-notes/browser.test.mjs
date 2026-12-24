import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { readFile } from 'node:fs/promises';

test('mocked study note generation, editing, copy, export and revocation', { timeout: 100000 }, async (t) => {
  assert.equal(process.env.FOCUSROOM_GROUNDING_MOCK, 'isolated-local');
  const nonce = process.env.FOCUSROOM_GROUNDING_NONCE;
  assert.ok(nonce, 'The local mock challenge is required.');
  const app = 'http://127.0.0.1:3000';
  const challenge = await fetch(app + '/__focusroom_grounding_mock', {
    headers: { 'x-focusroom-grounding-mock': nonce }, redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  assert.equal(challenge.status, 204, 'The Gemini no-network mock is required.');
  const directory = process.env.FOCUSROOM_BROWSER_TOOLS;
  assert.ok(directory, 'Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright directory.');
  const { chromium } = createRequire(resolve(directory, 'package.json'))('playwright');
  const fx = openFixtures();
  const stored = [];
  const responses = [];
  let browser, page;
  let stage = 'fixtures';
  try {
    const owner = await fx.user('Synthetic study note owner');
    const other = await fx.user('Synthetic study note outsider');
    const source = await quizDocument(fx, owner, stored);
    const foreign = await quizDocument(fx, other, stored, 'Synthetic foreign-only note source');
    stage = 'eligible document RPCs';
    const list = await owner.client.rpc('list_focusroom_quiz_documents').abortSignal(AbortSignal.timeout(4000));
    assert.ok(!list.error && list.data.some(({ id, title }) => id === source.id && title === source.title),
      'Owner document missing from authorized listing');
    assert.ok(!list.data.some(({ id }) => id === foreign.id), 'Foreign document entered listing');
    for (const [id, expected] of [[source.id, 'eligible'], [foreign.id, 'scope_unavailable']]) {
      const coverage = await owner.client.rpc('prepare_focusroom_quiz', { p_documents: [id] })
        .abortSignal(AbortSignal.timeout(4000));
      assert.ok(!coverage.error && coverage.data.status === expected, 'Selected coverage status mismatch');
    }

    stage = 'login';
    browser = await chromium.launch();
    page = await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on('response', (response) => {
      if (responses.length < 16 && new URL(response.url()).pathname === '/notes') responses.push(response.status());
    });
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    stage = 'document picker';
    await page.goto(app + '/notes');
    const toggle = page.getByRole('button', { name: /AI study notes/ });
    await toggle.click();
    const checkbox = page.getByRole('checkbox', { name: source.title, exact: true });
    await checkbox.waitFor({ state: 'visible' });
    assert.equal(await checkbox.count(), 1);
    assert.equal(await page.getByRole('checkbox', { name: foreign.title, exact: true }).count(), 0);
    await checkbox.check();
    await page.getByLabel('Study note title').fill('Laboratory review');
    await page.getByLabel('Note format').selectOption('exam-focused');
    stage = 'mocked generation';
    const panel = page.getByRole('region', { name: 'Private study notes' });
    await panel.getByRole('button', { name: 'Generate study note' }).click();
    await panel.getByRole('heading', { name: 'Laboratory review' }).waitFor();
    assert.equal(await panel.locator('blockquote').count(), 5);
    stage = 'edit and reload';
    await panel.getByText('Edit or rename').click();
    await panel.getByLabel('Note title', { exact: true }).fill('Renamed review');
    await panel.getByLabel('Personal edits').fill('Study this tomorrow');
    await panel.getByText('Save changes').click();
    await panel.getByRole('heading', { name: 'Renamed review' }).waitFor();
    await page.reload();
    await toggle.click();
    await panel.getByRole('button', { name: /Renamed review/ }).click();
    await panel.getByText('Study this tomorrow').waitFor();
    stage = 'copy and export';
    await page.context().grantPermissions(['clipboard-read','clipboard-write'], { origin: app });
    await panel.getByText('Copy', { exact: true }).click();
    await panel.getByText('Copied with citations.').waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(copied.includes(source.title) && copied.includes('Study this tomorrow'));
    const download = page.waitForEvent('download');
    await panel.getByText('Export .txt').click();
    assert.equal(await readFile(await (await download).path(), 'utf8'), copied);
    stage = 'source revocation and delete';
    ok(await source.bucket.remove([source.key]));
    await panel.getByText('Copy', { exact: true }).click();
    await panel.getByRole('alert').waitFor();
    assert.equal(await panel.locator('blockquote').count(), 0);
    await panel.getByText('Retry').click();
    page.once('dialog', dialog => dialog.accept());
    await panel.getByText('Delete study note').click();
    await panel.getByText('Your first study note will appear here.').waitFor();
  } catch (error) {
    t.diagnostic(JSON.stringify({ stage, responses }));
    throw error;
  } finally {
    try {
      await browser?.close();
      for (const { key, bucket } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
