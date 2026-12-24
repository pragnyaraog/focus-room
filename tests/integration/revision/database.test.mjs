import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { totp } from '../auth/totp-fixture.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { fingerprint } from '../../fixtures/grounding/documents.mjs';
import { mockQuiz } from '../../fixtures/quizzes/corpus.mjs';
import { mockDeck } from '../../fixtures/flashcards/corpus.mjs';
import { prepareQuizEvidence, validateQuiz } from '../../../lib/quizzes/quiz.mjs';
import { validateDeck } from '../../../lib/flashcards/deck.mjs';
import { dailyPlan } from '../../../lib/revision/plan.mjs';

test('daily revision isolates completions, verifies latest scores and removes revoked resources', { timeout: 90000 }, async () => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Plan owner');
    const other = await fx.user('Plan outsider');
    const rpc = async (user, args = {}) => ok(await user.client.rpc('focusroom_daily_revision', args));
    const first = await rpc(owner);
    assert.equal(first.status, 'ok');
    assert.deepEqual(first.resources, []);
    assert.equal(dailyPlan(first).cold, true);
    const task = key => ({ p_key: key, p_done: true, p_day: first.day });
    assert.equal((await rpc(owner, { ...task('start:notes'), p_day: '2000-01-01' })).status, 'unavailable');
    assert.ok((await owner.client.schema('focusroom_security').from('revision_completions').select('*')).error);
    assert.ok((await fx.admin.rpc('focusroom_daily_revision')).error);
    const note = ok(await owner.client.from('notes').insert({
      owner_id: owner.id, title: 'Synthetic physics', content: 'Test recall material',
    }).select('id').single());
    const mark = task('note:' + note.id);
    const results = await Promise.all([rpc(owner, mark),rpc(owner, mark)]);
    for (const result of results) assert.deepEqual(result.checked, [mark.p_key]);
    assert.deepEqual((await rpc(owner)).checked, [mark.p_key]);
    assert.deepEqual((await rpc(other)).resources, []);
    assert.equal((await rpc(other, mark)).status, 'unavailable');
    assert.deepEqual((await rpc(owner, { ...mark, p_done: false })).checked, []);
    ok(await owner.client.from('notes').update({ deleted_at: new Date().toISOString() }).eq('id', note.id));
    assert.equal((await rpc(owner, mark)).status, 'unavailable');

    const doc = await quizDocument(fx, owner, stored);
    const rows = ok(await owner.client.rpc('prepare_focusroom_quiz', { p_documents: [doc.id] })).items;
    const config = { documentIds: [doc.id], count: 5, format: 'mcq', style: 'mixed', topic: '', difficulty: 'medium' };
    const evidence = prepareQuizEvidence(rows, config);
    const prompt = evidence.map(({ id, content }) => ({ id, text: content }));
    const sources = rows.map(row => ({ chunk_id: row.chunk_id, object_id: row.object_id,
      object_version: row.object_version, page_number: row.page_number, chunk_index: row.chunk_index,
      source_start: row.source_start, source_end: row.source_end, digest: fingerprint(row.content) }));
    const publish = async (kind, params) => {
      const base = { p_actor: owner.id, p_request: randomUUID() };
      const claim = ok(await fx.admin.rpc('claim_focusroom_' + kind, base));
      return ok(await fx.admin.rpc('publish_focusroom_' + kind, { ...base, p_claim: claim.claim, p_aal: 'aal1',
        p_documents: [doc.id], p_sources: sources, p_title: 'Laboratory ' + kind, ...params }));
    };
    const questions = validateQuiz(JSON.stringify(mockQuiz(config, prompt)), config, evidence);
    const quiz = await publish('quiz', { p_count: 5, p_difficulty: config.difficulty, p_format: config.format, p_questions: questions });
    const deck = await publish('flashcards', { p_count: 5, p_difficulty: config.difficulty, p_style: config.style,
      p_cards: validateDeck(JSON.stringify(mockDeck(config, prompt)), config, evidence) });
    const study = await publish('study_note', { p_format: 'concise', p_blocks: rows.slice(0, 3).map((row, i) => ({
      heading: row.content.split('.')[0], excerpt: row.content, chunk_id: row.chunk_id,
      kind: ['Explanation','Key concept','Revision point'][i],
    })) });
    const attempt = async (action, id, answers = null) => ok(await owner.client.rpc('focusroom_quiz_workspace',
      { p_action: action, p_quiz: quiz, p_attempt: id, p_answers: answers }));
    const id = randomUUID();
    await attempt('start', id);
    assert.equal(dailyPlan(await rpc(owner)).cold, true);
    await attempt('submit', id, [{ questionId: 1, optionId: 'A' }, { questionId: 2, optionId: 'D' }]);
    ok(await owner.client.rpc('focusroom_flashcard_workspace', { p_action: 'rate', p_deck: deck, p_event: randomUUID(),
      p_card: 1, p_session: randomUUID(), p_revision: 0, p_rating: 'again' }));
    const facts = await rpc(owner);
    const card = facts.resources.find(t => t.key === 'deck:' + deck);
    assert.deepEqual([card.due, card.new, card.reviewed, card.difficult], [0, 4, 1, 1]);
    const plan = dailyPlan(facts);
    assert.deepEqual(plan.topics, [{ title: doc.title, correct: 1, answered: 2 }]);
    assert.equal(plan.tasks[0].key, 'quiz:' + quiz);
    assert.equal(plan.tasks[1].key, 'study:' + study);
    assert.deepEqual((await rpc(other)).resources, []);
    const markQuiz = task('quiz:' + quiz);
    assert.equal(dailyPlan(await rpc(owner, markQuiz)).completed, 1);
    const second = randomUUID();
    await attempt('start', second);
    await attempt('submit', second, questions.map((q, i) => ({ questionId: i + 1, optionId: q.correct })));
    const improved = dailyPlan(await rpc(owner));
    assert.deepEqual(improved.topics, []);
    assert.equal(improved.completed, 1);
    ok(await doc.bucket.remove([doc.key]));
    const revoked = await rpc(owner);
    assert.deepEqual(revoked.resources, []);
    assert.deepEqual(revoked.checked, []);
    assert.equal((await rpc(owner, markQuiz)).status, 'unavailable');

    const factor = ok(await owner.client.auth.mfa.enroll({ factorType: 'totp' }));
    ok(await owner.client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));
    assert.equal((await rpc(owner)).status, 'ok');
    ok(await owner.client.auth.signInWithPassword({ email: owner.email, password: owner.password }));
    assert.deepEqual(await rpc(owner), { status: 'unavailable' });
    assert.deepEqual(await rpc(owner, task('start:notes')), { status: 'unavailable' });
  } finally {
    try { for (const { bucket, key } of stored) ok(await bucket.remove([key])); }
    finally { await fx.cleanup(); }
  }
});

test('summary recommendations follow room membership and never return chat text', { timeout: 60000 }, async () => {
  const fx = openFixtures();
  try {
    const host = await fx.user('Revision host');
    const member = await fx.user('Revision member');
    const room = await fx.room(host, true);
    assert.equal(ok(await fx.admit(member, room, room.code)).status, 'admitted');
    const session = ok(await member.client.from('study_sessions').insert({
      user_id: member.id, room_id: room.id, topic: 'Optics',
    }).select('id').single()).id;
    const message = ok(await host.client.from('room_messages').insert({
      room_id: room.id, sender_id: host.id, type: 'text', content: 'Synthetic chat excerpt',
    }).select('id').single());
    ok(await member.client.rpc('finish_focusroom_session', { p_session: session }));
    const { source } = ok(await member.client.rpc('focusroom_session_summaries', {
      p_action: 'prepare', p_session: session, p_room: room.id,
    }));
    ok(await fx.admin.rpc('publish_focusroom_session_summary', {
      p_actor: member.id, p_aal: 'aal1', p_session: session, p_until: source.until, p_live: false,
      p_fingerprint: source.fingerprint, p_board: null, p_picks: [{ id: message.id, kind: 'concept', start: 0, length: 9 }],
    }));
    const get = async user => ok(await user.client.rpc('focusroom_daily_revision', {}));
    const visible = await get(member);
    assert.equal(visible.resources[0].key, 'summary:' + session);
    assert.equal(visible.resources[0].title, 'Optics');
    assert.ok(!JSON.stringify(visible).includes('Synthetic chat excerpt'));
    assert.deepEqual((await get(host)).resources, []);
    ok(await host.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: member.id }));
    assert.deepEqual((await get(member)).resources, []);
  } finally { await fx.cleanup(); }
});
