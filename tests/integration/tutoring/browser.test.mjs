import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { passage } from '../../fixtures/grounding/documents.mjs';
import { CLARIFY_TOPIC } from '../../../lib/langgraph/study-plan.mjs';

test('mocked study assistant follows selected context and regenerates using the original mode', { timeout: 100000 }, async () => {
  assert.equal(process.env.FOCUSROOM_GROUNDING_MOCK, 'isolated-local');
  const challenge = process.env.FOCUSROOM_GROUNDING_NONCE;
  assert.ok(challenge, 'Set the same isolated mock challenge in both terminals.');
  const probe = await fetch('http://127.0.0.1:3000/__focusroom_grounding_mock', {
    headers: { 'x-focusroom-grounding-mock': challenge }, redirect: 'error', signal: AbortSignal.timeout(3000),
  });
  assert.equal(probe.status, 204, 'The local Gemini no-network mock is required.');
  const directory = process.env.FOCUSROOM_BROWSER_TOOLS;
  assert.ok(directory, 'Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright directory.');
  const { chromium } = createRequire(resolve(directory, 'package.json'))('playwright');
  const fx = openFixtures();
  let owner;
  let browser;
  const app = 'http://127.0.0.1:3000';
  try {
    owner = await fx.user('Synthetic tutoring browser learner');
    const session = ok(await owner.client.from('doubt_sessions').insert({
      user_id: owner.id, title: 'Synthetic tutoring browser thread',
    }).select('id').single());
    browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto(app + '/login');
    await page.getByLabel('Email address', { exact: true }).fill(owner.email);
    await page.getByLabel('Password', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto(app + '/doubt-solver/' + session.id);
    const mode = page.getByLabel('Explanation mode');
    await mode.selectOption('steps');
    await page.locator('input[type=file]').setInputFiles({
      name: 'synthetic-alder.txt', mimeType: 'text/plain', buffer: Buffer.from(passage),
    });
    await page.getByText('Document scope · Selected document: synthetic-alder.txt', { exact: true }).waitFor();
    const marker = page.getByRole('button', { name: 'Show source 1', exact: true });
    async function ask(question) {
      await page.getByPlaceholder('Ask a question or paste your doubt...').fill(question);
      await page.getByRole('button', { name: 'Send query', exact: true }).click();
    }
    await ask('What is Project Alder?');
    await marker.first().waitFor();
    await ask('Explain its advantages.');
    await marker.nth(1).waitFor();

    const userRows = async () => ok(await owner.client.from('doubt_messages')
      .select('id,explanation_preference,retrieval_document_ids').eq('session_id', session.id)
      .eq('sender', 'user').order('created_at'));
    const questions = await userRows();
    assert.equal(questions.length, 2);
    assert.deepEqual(questions.map((question) => question.explanation_preference), ['steps', 'steps']);
    assert.equal(questions[0].retrieval_document_ids.length, 1);
    assert.deepEqual(questions[0].retrieval_document_ids, questions[1].retrieval_document_ids);

    await page.getByRole('button', { name: 'Remove attachment', exact: true }).click();
    await page.getByText('Document scope · Personal collection', { exact: true }).waitFor();
    await ask('Explain its advantages.');
    await page.getByText(CLARIFY_TOPIC, { exact: true }).waitFor();
    assert.equal((await userRows()).length, 2);

    const reply = async () => ok(await owner.client.from('doubt_messages').select('id,answer_revision,retrieval_document_ids')
      .eq('reply_to_id', questions[0].id).single());
    const first = await reply();
    await page.reload();
    await mode.selectOption('exam');
    const regenerate = page.getByRole('button', { name: 'Regenerate AI response' }).first();
    await marker.first().click();
    await page.getByText('Text passage 1', { exact: true }).waitFor();
    await regenerate.hover();
    await regenerate.click();
    await page.getByText('Text passage 1', { exact: true }).waitFor({ state: 'hidden' });
    await marker.first().click();
    await page.getByText('Text passage 1', { exact: true }).waitFor();
    const second = await reply();
    assert.equal(second.id, first.id);
    assert.notEqual(second.answer_revision, first.answer_revision);
    assert.deepEqual(second.retrieval_document_ids, questions[0].retrieval_document_ids);
    assert.equal((await userRows()).length, 2);
  } finally {
    try {
      await browser?.close();
      if (owner) {
        const bucket = owner.client.storage.from('documents');
        const objects = ok(await bucket.list(owner.id));
        if (objects.length) ok(await bucket.remove(objects.map(({ name }) => owner.id + '/' + name)));
      }
    } finally { await fx.cleanup(); }
  }
});
