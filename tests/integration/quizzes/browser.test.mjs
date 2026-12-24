import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { answerKeyMarker } from '../../fixtures/quizzes/corpus.mjs';

async function probeEligibility(actor, own, foreign) {
  const safe = async (operation, summarize) => {
    try {
      const { data, error, status } = await operation.abortSignal(AbortSignal.timeout(3500));
      return { httpStatus: status, errorCode: /^[A-Z0-9]{5,12}$/.test(error?.code ?? '')
        ? error.code : error ? 'request_failed' : null, ...(!error && summarize(data)) };
    } catch {
      return { errorCode: 'request_failed' };
    }
  };
  const coverage = (document) => safe(actor.client.rpc('prepare_focusroom_quiz', {
    p_documents: [document.id],
  }), (data) => ({
    status: ['eligible', 'scope_unavailable', 'selected_not_indexed', 'no_documents'].includes(data?.status)
      ? data.status : 'unexpected',
    chunks: Array.isArray(data?.items) ? data.items.length : null,
  }));
  const [listing, ownCoverage, foreignCoverage] = await Promise.all([
    safe(actor.client.rpc('list_focusroom_quiz_documents'), (data) => ({
      rows: Array.isArray(data) ? data.length : null,
      ownIdListed: data?.some(({ id }) => id === own.id),
      ownTitleMatches: data?.some(({ id, title }) => id === own.id && title === own.title),
      foreignIdListed: data?.some(({ id }) => id === foreign.id),
    })),
    coverage(own),
    coverage(foreign),
  ]);
  return { listing, ownCoverage, foreignCoverage };
}

test('mocked quiz generation, private answer keys, scoring, reload, retake and revocation', { timeout: 100000 }, async (t) => {
  assert.equal(process.env.FOCUSROOM_GROUNDING_MOCK, 'isolated-local');
  const nonce = process.env.FOCUSROOM_GROUNDING_NONCE;
  assert.ok(nonce, 'The local quiz mock challenge is required.');
  const probe = await fetch('http://127.0.0.1:3000/__focusroom_grounding_mock', {
    headers: { 'x-focusroom-grounding-mock': nonce }, redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  assert.equal(probe.status, 204, 'The Gemini no-network mock is required.');
  const directory = process.env.FOCUSROOM_BROWSER_TOOLS;
  assert.ok(directory, 'Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright directory.');
  const { chromium } = createRequire(resolve(directory, 'package.json'))('playwright');
  const fx = openFixtures();
  const stored = [];
  let browser;
  const app = 'http://127.0.0.1:3000';
  try {
    const owner = await fx.user('Synthetic quiz browser owner');
    const stranger = await fx.user('Synthetic quiz browser outsider');
    const source = await quizDocument(fx, owner, stored);
    const foreign = await quizDocument(fx, stranger, stored, 'Synthetic stranger-only records');
    const [ownerProbe, strangerProbe] = await Promise.all([
      probeEligibility(owner, source, foreign),
      probeEligibility(stranger, foreign, source),
    ]);
    for (const result of [ownerProbe, strangerProbe]) {
      assert.ok(result.listing.ownTitleMatches && !result.listing.foreignIdListed &&
        result.ownCoverage.status === 'eligible' && result.ownCoverage.chunks === 5 &&
        result.foreignCoverage.status === 'scope_unavailable' && result.foreignCoverage.chunks === 0,
      'Synthetic listing or coverage precondition failed: ' + JSON.stringify({ ownerProbe, strangerProbe }));
    }

    browser = await chromium.launch();
    const page = await browser.newPage();
    const beforeSubmit = [];
    let watch = true;
    page.on('response', (response) => {
      if (watch && new URL(response.url()).pathname === '/quizzes') {
        beforeSubmit.push(response.text().then((body) => ({
          leaked: body.includes(answerKeyMarker) || body.includes('"correctOption"'),
        })));
      }
    });
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    const navigation = await page.goto(app + '/quizzes');
    const ownCheckbox = page.getByRole('checkbox', { name: source.title, exact: true });
    const foreignCheckbox = page.getByRole('checkbox', { name: foreign.title, exact: true });
    try {
      // The root loading boundary can resolve after the document load event.
      await ownCheckbox.waitFor({ state: 'visible', timeout: 10000 });
      assert.equal(await ownCheckbox.count(), 1);
      assert.equal(await foreignCheckbox.count(), 0);
    } catch (error) {
      const ui = await page.evaluate(({ ownTitle, foreignTitle }) => {
        const inputs = [...document.querySelectorAll('main input[type="checkbox"]')];
        const hasLabel = (title) => inputs.some((input) =>
          [...input.labels].some((label) => label.textContent.trim() === title));
        const mainText = document.querySelector('main')?.textContent ?? '';
        return {
          onQuizRoute: location.pathname === '/quizzes',
          quizHeading: [...document.querySelectorAll('h1')].some((element) => element.textContent.trim() === 'AI Quizzes'),
          configurationForm: Boolean(document.querySelector('main form')),
          nativeCheckboxes: inputs.length,
          ownerNativeLabelPresent: hasLabel(ownTitle),
          strangerNativeLabelPresent: hasLabel(foreignTitle),
          accessibleOwnerMatch: false,
          documentListError: mainText.includes('Could not load your indexed documents.'),
          unavailableError: mainText.includes('Quiz or source no longer available.'),
          emptyDocumentPicker: mainText.includes('Index a personal document in'),
        };
      }, { ownTitle: source.title, foreignTitle: foreign.title }).catch(() => null);
      if (ui) ui.accessibleOwnerMatch = (await ownCheckbox.count().catch(() => 0)) > 0;
      t.diagnostic(JSON.stringify({ ownerProbe, strangerProbe, navigationStatus: navigation?.status(), ui }));
      throw error;
    }
    await page.getByLabel('Quiz title').fill('Synthetic laboratory quiz');
    await ownCheckbox.check();
    assert.ok(await ownCheckbox.isChecked());
    await page.getByLabel('Difficulty').selectOption('hard');
    await page.getByLabel('Question format').selectOption('mixed');
    await page.getByRole('button', { name: 'Generate Quiz', exact: true }).click();
    await page.getByText('Hard · 5 questions', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Start attempt' }).click();
    await page.getByText(/Question 1 of 5/).waitFor();
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: 'Next question' }).click();
    await page.getByText(/Question 2 of 5/).waitFor();
    await page.getByRole('radio').nth(1).check();
    await page.getByRole('button', { name: 'Previous question' }).click();
    assert.ok(await page.getByRole('radio').first().isChecked());
    assert.equal(await page.getByText(answerKeyMarker, { exact: false }).count(), 0);
    assert.ok(beforeSubmit.length >= 3);
    assert.ok((await Promise.all(beforeSubmit)).every(({ leaked }) => !leaked));
    watch = false;
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Submit attempt' }).click();
    await page.getByText('Score 20%', { exact: true }).waitFor();
    await page.getByText('5 questions · 1 correct · 1 incorrect · 3 unanswered', { exact: true }).waitFor();
    await page.getByText(answerKeyMarker, { exact: false }).first().waitFor();
    await page.getByText('Source · Synthetic laboratory records · Page 1', { exact: true }).click();
    await page.getByText('The recorded answer is Amber jars.', { exact: true }).waitFor();

    await page.reload();
    await page.getByText(/Latest score 20%/).waitFor();
    await page.getByRole('button', { name: 'Open quiz' }).click();
    await page.getByRole('button', { name: 'Review 20% attempt' }).click();
    await page.getByRole('button', { name: 'Retake quiz' }).click();
    await page.getByText(/Question 1 of 5 · 0 answered/).waitFor();
    await page.getByRole('button', { name: 'Exit attempt' }).click();
    await page.getByRole('button', { name: 'Review 20% attempt' }).waitFor();
    await page.getByRole('button', { name: 'Resume attempt' }).waitFor();

    ok(await source.bucket.remove([source.key]));
    await page.getByRole('button', { name: 'Review 20% attempt' }).click();
    await page.getByRole('alert').getByText('Quiz or source no longer available.', { exact: true }).waitFor();
    await page.reload();
    await page.getByText('Source no longer available', { exact: true }).waitFor();
    assert.equal(await page.getByText(answerKeyMarker, { exact: false }).count(), 0);
  } finally {
    try {
      await browser?.close();
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
