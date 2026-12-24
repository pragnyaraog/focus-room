import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { fingerprint } from '../../fixtures/grounding/documents.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { mockQuiz } from '../../fixtures/quizzes/corpus.mjs';
import { prepareQuizEvidence, validateQuiz } from '../../../lib/quizzes/quiz.mjs';

test('quiz ownership, atomic publication, source revocation and idempotent scoring', { timeout: 90000 }, async (t) => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Synthetic quiz owner');
    const other = await fx.user('Synthetic quiz outsider');
    const source = await quizDocument(fx, owner, stored);
    assert.deepEqual(ok(await other.client.rpc('list_focusroom_quiz_documents')), []);
    const prepare = (actor, ids) => actor.client.rpc('prepare_focusroom_quiz', { p_documents: ids });
    assert.equal(ok(await prepare(other, [source.id])).status, 'scope_unavailable');
    const unfinished = ok(await fx.admin.from('documents').insert({
      owner_id: owner.id, title: 'Synthetic pending file', file_url: owner.id + '/pending.txt',
    }).select('id').single());
    assert.equal(ok(await prepare(owner, [unfinished.id])).status, 'selected_not_indexed');
    const result = ok(await prepare(owner, [source.id]));
    assert.equal(result.status, 'eligible');

    const config = { documentIds: [source.id], title: 'Laboratory quiz', topic: '', difficulty: 'hard', count: 5, format: 'mcq' };
    const evidence = prepareQuizEvidence(result.items, config);
    const draft = mockQuiz(config, evidence.map(({ id, content }) => ({ id, text: content })));
    const questions = validateQuiz(JSON.stringify(draft), config, evidence);
    assert.equal(questions.length, 5);
    const sources = result.items.map((row) => ({
      chunk_id: row.chunk_id, object_id: row.object_id, object_version: row.object_version,
      page_number: row.page_number, chunk_index: row.chunk_index, source_start: row.source_start,
      source_end: row.source_end, digest: fingerprint(row.content),
    }));
    const claim = (request) => fx.admin.rpc('claim_focusroom_quiz', { p_actor: owner.id, p_request: request });
    const request = randomUUID();
    const claims = await Promise.all([claim(request), claim(request)]).then((rows) => rows.map(ok));
    assert.equal(claims.filter((row) => row.claim).length, 1);
    const args = {
      p_actor: owner.id, p_aal: 'aal1', p_request: request, p_claim: claims.find((row) => row.claim).claim,
      p_title: config.title, p_difficulty: config.difficulty, p_format: config.format,
      p_count: config.count, p_documents: config.documentIds, p_questions: questions, p_sources: sources,
    };
    const publish = (changes) => fx.admin.rpc('publish_focusroom_quiz', { ...args, ...changes });
    const act = (actor, action, quizId = null, attemptId = null, answers = null) =>
      actor.client.rpc('focusroom_quiz_workspace', {
        p_action: action, p_quiz: quizId, p_attempt: attemptId, p_answers: answers,
      });
    const workspace = async (...params) => ok(await act(...params));
    const unavailable = { status: 'unavailable' };
    assert.ok((await owner.client.rpc('publish_focusroom_quiz', args)).error);
    assert.ok((await publish({ p_questions: questions.slice(0, 4) })).error);
    assert.ok((await publish({ p_questions: [{ ...questions[0], excerpt: 'Made up' }, ...questions.slice(1)] })).error);
    assert.deepEqual((await workspace(owner, 'library')).quizzes, []);
    const id = ok(await publish());
    assert.equal(ok(await claim(request)).quizId, id);
    assert.deepEqual(await workspace(other, 'open', id), unavailable);
    assert.equal((await workspace(owner, 'library')).quizzes[0].title, config.title);

    async function start(attempt = randomUUID()) {
      const result = await workspace(owner, 'start', id, attempt);
      assert.equal(result.attemptId, attempt);
      for (const row of result.questions) assert.deepEqual(Object.keys(row).sort(), ['id', 'options', 'text', 'type']);
      return attempt;
    }
    const attempt = await start();
    assert.equal(await start(attempt), attempt);
    assert.deepEqual(await workspace(owner, 'review', id, attempt), unavailable);
    assert.deepEqual(await workspace(other, 'submit', id, attempt, []), unavailable);
    assert.ok((await owner.client.schema('focusroom_security').from('quiz_attempts').update({ correct: 99 }).eq('id', attempt)).error);
    for (const answers of [
      [{ questionId: 6, optionId: 'A' }], [{ questionId: 1, optionId: 'E' }],
      [{ questionId: 1, optionId: 'A' }, { questionId: 1, optionId: 'B' }],
    ]) assert.ok((await act(owner, 'submit', id, attempt, answers)).error);
    const mixed = [{ questionId: 1, optionId: 'A' }, { questionId: 2, optionId: 'D' }];
    const [first, replay] = await Promise.all([
      workspace(owner, 'submit', id, attempt, mixed), workspace(owner, 'submit', id, attempt, mixed),
    ]);
    assert.deepEqual(first, replay);
    assert.deepEqual([first.correct, first.incorrect, first.unanswered, first.percentage], [1, 1, 3, 20]);
    assert.deepEqual(await workspace(owner, 'submit', id, attempt, []), first);
    assert.deepEqual(await workspace(other, 'review', id, attempt), unavailable);
    assert.equal(first.results[0].source.page, evidence[0].pageNumber);
    assert.equal(first.results[0].source.title, 'Synthetic laboratory records');
    assert.equal(first.results[0].source.sourceEnd - first.results[0].source.sourceStart,
      first.results[0].source.excerpt.length);

    for (const [option, expected] of [['A', [5,0,0,100]], ['B', [0,5,0,0]], [null, [0,0,5,0]]]) {
      const next = await start();
      const selections = option ? [1,2,3,4,5].map((questionId) => ({ questionId, optionId: option })) : [];
      const score = await workspace(owner, 'submit', id, next, selections);
      assert.deepEqual([score.correct, score.incorrect, score.unanswered, score.percentage], expected);
    }
    assert.equal((await workspace(owner, 'open', id)).attempts.length, 4);
    assert.deepEqual(await workspace(owner, 'review', id, attempt), first);

    const revokedRequest = randomUUID();
    const revokedClaim = ok(await claim(revokedRequest));
    ok(await source.bucket.remove([source.key]));
    assert.equal(ok(await prepare(owner, [source.id])).status, 'scope_unavailable');
    assert.equal((await publish({ p_request: revokedRequest, p_claim: revokedClaim.claim })).error?.code, '42501');
    for (const action of ['open','start','resume','submit','review']) {
      assert.deepEqual(await workspace(owner, action, id, attempt, []), unavailable);
    }
    assert.deepEqual((await workspace(owner, 'library')).quizzes, [{ id, unavailable: true }]);
    t.diagnostic(JSON.stringify({ incorrectScores: 0, unauthorizedExposures: 0, preSubmissionKeyLeaks: 0,
      invalidPartialQuizzesPublished: 0, duplicateCompletedAttempts: 0, sourceMetadataChecks: 3 }));
  } finally {
    try {
      for (const { key, bucket } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
