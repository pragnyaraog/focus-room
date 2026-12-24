import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { fingerprint } from '../../fixtures/grounding/documents.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { mockDeck } from '../../fixtures/flashcards/corpus.mjs';
import { prepareDeckEvidence, validateDeck } from '../../../lib/flashcards/deck.mjs';

test('flashcard publication, source isolation, scheduling, concurrency and replay', { timeout: 90000 }, async (t) => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Synthetic deck owner');
    const other = await fx.user('Synthetic deck outsider');
    const source = await quizDocument(fx, owner, stored);
    const prepare = (actor, id) => actor.client.rpc('prepare_focusroom_quiz', { p_documents: [id] });
    assert.equal(ok(await prepare(other, source.id)).status, 'scope_unavailable');
    const unfinished = ok(await fx.admin.from('documents').insert({
      owner_id: owner.id, title: 'Synthetic unfinished deck source', file_url: owner.id + '/pending.pdf',
    }).select('id').single());
    assert.equal(ok(await prepare(owner, unfinished.id)).status, 'selected_not_indexed');
    const rows = ok(await prepare(owner, source.id)).items;
    const config = { documentIds: [source.id], title: 'Synthetic deck', topic: '', difficulty: 'medium', count: 5, style: 'mixed' };
    const evidence = prepareDeckEvidence(rows, config);
    const cards = validateDeck(JSON.stringify(mockDeck(config, evidence.map(({ id, content }) => ({ id, text: content })))), config, evidence);
    assert.equal(cards.length, 5);
    const snapshots = rows.map((row) => ({
      chunk_id: row.chunk_id, object_id: row.object_id, object_version: row.object_version,
      page_number: row.page_number, chunk_index: row.chunk_index, source_start: row.source_start,
      source_end: row.source_end, digest: fingerprint(row.content),
    }));
    const request = randomUUID();
    const claim = (id) => fx.admin.rpc('claim_focusroom_flashcards', { p_actor: owner.id, p_request: id });
    const claims = (await Promise.all([claim(request), claim(request)])).map(ok);
    assert.equal(claims.filter((entry) => entry.claim).length, 1);
    const args = { p_actor: owner.id, p_aal: 'aal1', p_request: request, p_claim: claims.find((row) => row.claim).claim,
      p_title: config.title, p_difficulty: config.difficulty, p_style: config.style, p_count: config.count,
      p_documents: config.documentIds, p_cards: cards, p_sources: snapshots };
    const publish = (changes) => fx.admin.rpc('publish_focusroom_flashcards', { ...args, ...changes });
    const workspace = async (actor, action, id, extra) => ok(await actor.client.rpc('focusroom_flashcard_workspace', {
      p_action: action, p_deck: id, ...extra,
    }));
    assert.ok((await owner.client.rpc('publish_focusroom_flashcards', args)).error);
    assert.ok((await publish({ p_cards: cards.slice(0, 4) })).error);
    assert.ok((await publish({ p_cards: [{ ...cards[0], excerpt: 'Invented evidence' }, ...cards.slice(1)] })).error);
    assert.deepEqual((await workspace(owner, 'library')).decks, []);
    const id = ok(await publish());
    assert.equal(ok(await claim(request)).deckId, id);
    const unavailable = { status: 'unavailable' };
    for (const action of ['open', 'queue', 'practice', 'source', 'rate', 'summary']) {
      assert.deepEqual(await workspace(other, action, id), unavailable);
    }
    assert.deepEqual((await workspace(other, 'library')).decks, []);
    assert.ok((await owner.client.schema('focusroom_security').from('flashcard_state').update({ days: 99 }).eq('deck_id', id)).error);
    assert.deepEqual((await workspace(owner, 'queue', id)).cards.map(({ id }) => id), [1, 2, 3, 4, 5]);
    const quote = (await workspace(owner, 'source', id, { p_card: 1 })).source;
    assert.equal(quote.page, evidence[0].pageNumber);
    assert.equal(quote.sourceEnd - quote.sourceStart, quote.excerpt.length);

    const session = randomUUID();
    const rating = (card, mark, event = randomUUID()) => ({ p_card: card, p_event: event,
      p_revision: 0, p_rating: mark, p_session: session });
    const rate = (input) => workspace(owner, 'rate', id, input);
    const first = rating(1, 'again');
    for (const invalid of [{ ...first, p_card: 6 }, { ...first, p_rating: 'invalid' }]) {
      const rejected = await owner.client.rpc('focusroom_flashcard_workspace', { p_action: 'rate', p_deck: id, ...invalid });
      assert.ok(rejected.error);
    }
    const replayed = await Promise.all([rate(first), rate(first)]);
    assert.deepEqual(replayed[0].review, replayed[1].review);
    assert.deepEqual(replayed.map((row) => row.ratings.total), [1, 1]);
    assert.equal(replayed[0].review.lapses, 1);
    assert.equal(replayed[0].review.days, 0);
    assert.equal(Date.parse(replayed[0].review.dueAt) - Date.parse(replayed[0].review.reviewedAt), 600000);
    assert.equal((await rate({ ...first, p_rating: 'easy' })).status, 'conflict');
    const race = await Promise.all([rate(rating(2, 'hard')), rate(rating(2, 'hard'))]);
    assert.deepEqual(race.map((row) => row.status).sort(), ['ok', 'stale']);
    for (const [card, mark, days] of [[3, 'good', 3], [4, 'easy', 7], [5, 'hard', 1]]) {
      const result = await rate(rating(card, mark));
      assert.equal(result.review.days, days);
      assert.equal(Date.parse(result.review.dueAt) - Date.parse(result.review.reviewedAt), days * 86400000);
    }
    assert.deepEqual((await workspace(owner, 'queue', id)).cards, []);
    assert.equal((await workspace(owner, 'practice', id)).cards.length, 5);
    assert.deepEqual((await workspace(owner, 'summary', id, { p_session: session })).ratings,
      { total: 5, again: 1, hard: 2, good: 1, easy: 1 });
    assert.equal((await workspace(owner, 'open', id)).progress.reviewed, 5);

    const next = randomUUID();
    const nextClaim = ok(await claim(next)).claim;
    ok(await source.bucket.remove([source.key]));
    ok(await source.bucket.upload(source.key, source.file, { contentType: source.mime }));
    assert.equal((await publish({ p_request: next, p_claim: nextClaim })).error?.code, '42501');
    for (const action of ['open', 'queue', 'practice', 'source', 'rate', 'summary']) {
      assert.deepEqual(await workspace(owner, action, id, first), unavailable);
    }
    assert.deepEqual((await workspace(owner, 'library')).decks, [{ id, unavailable: true }]);
    t.diagnostic('No unauthorized exposure, invalid partial publication, unexpected scheduling outcome or duplicate review effect.');
  } finally {
    try {
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
