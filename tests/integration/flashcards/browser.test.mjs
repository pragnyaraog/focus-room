import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { quizFacts } from '../../fixtures/quizzes/corpus.mjs';

test('mocked deck generation, scheduled review, reload and source revocation', { timeout: 100000 }, async (t) => {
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
    const owner = await fx.user('Synthetic flashcard owner');
    const other = await fx.user('Synthetic flashcard outsider');
    const source = await quizDocument(fx, owner, stored);
    const foreign = await quizDocument(fx, other, stored, 'Synthetic foreign-only deck source');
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
      if (responses.length < 16 && new URL(response.url()).pathname === '/flashcards') responses.push(response.status());
    });
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    stage = 'document picker';
    await page.goto(app + '/flashcards');
    const checkbox = page.getByRole('checkbox', { name: source.title, exact: true });
    await checkbox.waitFor({ state: 'visible' });
    assert.equal(await checkbox.count(), 1);
    assert.equal(await page.getByRole('checkbox', { name: foreign.title, exact: true }).count(), 0);
    await checkbox.check();
    await page.getByLabel('Deck title').fill('Synthetic revision deck');
    await page.getByLabel('Number of cards').selectOption('5');
    await page.getByLabel('Difficulty').selectOption('hard');
    await page.getByLabel('Card style').selectOption('mixed');
    stage = 'mock generation and publication';
    await page.getByRole('button', { name: 'Generate deck', exact: true }).click();
    const open = page.getByRole('region', { name: 'Open deck' });
    const library = page.getByRole('region', { name: 'Deck library' });
    await open.getByRole('heading', { name: 'Synthetic revision deck' }).waitFor();
    stage = 'review and authorized source';
    await open.getByRole('button', { name: 'Start review' }).click();
    await open.getByRole('heading', { name: quizFacts[0][0], exact: true }).waitFor();
    assert.equal(await open.getByRole('button', { name: 'Again', exact: true }).count(), 0);
    await open.getByRole('button', { name: 'Reveal answer' }).click();
    await open.getByText(quizFacts[0][1], { exact: true }).waitFor();
    await open.getByRole('button', { name: 'Show source' }).click();
    await open.getByText(source.title + ' · Page 1', { exact: true }).waitFor();
    await open.getByRole('button', { name: 'Again', exact: true }).click();
    for (let index = 1; index < 5; index += 1) {
      await open.getByText('Card ' + (index + 1) + ' of 5', { exact: true }).waitFor();
      await open.getByRole('button', { name: 'Reveal answer' }).click();
      await open.getByRole('button', { name: 'Good', exact: true }).click();
    }
    await open.getByText('5 cards reviewed · 0 still due · 0 new', { exact: true }).waitFor();
    stage = 'reload and queue';
    await page.reload();
    await library.getByText('5 cards · 0 new · 0 due · 5 later', { exact: true }).waitFor();
    await library.getByRole('button', { name: 'Open deck' }).click();
    await open.getByRole('button', { name: 'Start review' }).click();
    await open.getByText('No cards are currently due.', { exact: true }).waitFor();
    await open.getByRole('button', { name: 'Practice all cards' }).click();
    await open.getByText('Practice · No scheduling changes · Card 1 of 5', { exact: true }).waitFor();
    stage = 'source revocation';
    ok(await source.bucket.remove([source.key]));
    await open.getByRole('button', { name: 'Reveal answer' }).click();
    await open.getByRole('button', { name: 'Show source' }).click();
    await page.getByRole('alert').filter({ hasText: /^Deck or source no longer available\.$/ }).waitFor();
    assert.equal(await open.count(), 0);
    await page.reload();
    await library.getByText('Source no longer available', { exact: true }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Synthetic revision deck' }).count(), 0);
  } catch (error) {
    const ui = page ? await page.evaluate(() => {
      const message = document.querySelector('[role="alert"]')?.textContent ?? '';
      return { flashcardsRoute: location.pathname === '/flashcards', form: Boolean(document.querySelector('main form')),
        alert: Boolean(message), quota: /quota|limit/i.test(message), provider: /provider|generation|generate/i.test(message),
        unavailable: /unavailable/i.test(message) };
    }).catch(() => null) : null;
    t.diagnostic(JSON.stringify({ stage, responses, ui }));
    throw error;
  } finally {
    try {
      await browser?.close();
      for (const { key, bucket } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
