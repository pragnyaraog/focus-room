import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDocumentEmbedding } from '../../../lib/documents/embeddings.mjs';
import { checkRetrievalScope, evidenceBlock, packEvidence, resolveRetrievalScope, retrieveDocumentEvidence }
  from '../../../lib/documents/retrieval.mjs';
import { corpus, measure, queries, vector } from '../../fixtures/retrieval/corpus.mjs';

const first = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const roomId = '33333333-3333-4333-8333-333333333333';
const scope = resolveRetrievalScope(null, { mode: 'selected', documentIds: [first, second] });
const supabase = (callback) => ({ rpc(name, payload) {
  assert.equal(name, 'retrieve_focusroom_evidence');
  return { async abortSignal(signal) { assert.ok(!signal.aborted); return callback(payload); } };
} });

function row(overrides = {}) {
  return {
    document_id: first, chunk_id: second, document_title: 'Synthetic source', chunk_index: 0,
    content: 'A relevant synthetic passage.', page_number: 2, source_start: 0, source_end: 29,
    similarity: .9, ...overrides,
  };
}

test('retrieval scopes are explicit, bounded, deduplicated and bound to the thread room', () => {
  assert.deepEqual(resolveRetrievalScope(null), { mode: 'personal', roomId: null, documentIds: null });
  assert.deepEqual(resolveRetrievalScope(roomId), { mode: 'room', roomId, documentIds: null });
  assert.equal(resolveRetrievalScope(null, { mode: 'room' }), null);
  assert.equal(resolveRetrievalScope(roomId, { mode: 'personal' }), null);
  assert.equal(resolveRetrievalScope(null, { mode: 'selected', documentIds: Array(11).fill(first) }), null);
  assert.equal(resolveRetrievalScope(null, { mode: 'selected', documentIds: [first, 'bad'] }), null);
  assert.deepEqual(resolveRetrievalScope(roomId, { mode: 'selected', documentIds: [first, first] }),
    { mode: 'selected', roomId, documentIds: [first] });
});

test('selected scopes send every ID through both RPC calls and preserve provenance', async () => {
  const client = supabase((args) => {
    assert.deepEqual(args.p_documents, [first, second]);
    assert.equal(args.p_scope, 'selected');
    assert.equal(args.p_room, null);
    return { data: args.p_query ? { status: 'evidence', items: [row()] } : { status: 'eligible' } };
  });
  assert.equal((await checkRetrievalScope(client, scope)).status, 'eligible');
  const result = await retrieveDocumentEvidence({ supabase: client, scope, question: 'A question',
    embed: async ({ contents, config }) => {
      assert.equal(contents, 'A question');
      assert.equal(config.outputDimensionality, 768);
      assert.ok(!config.abortSignal.aborted);
      return { success: true, values: vector(1) };
    } });
  assert.deepEqual(result, { status: 'evidence', context: [{
    documentId: first, chunkId: second, documentTitle: 'Synthetic source', chunkIndex: 0,
    content: 'A relevant synthetic passage.', pageNumber: 2, sourceStart: 0, sourceEnd: 29, similarity: .9,
  }] });
});

test('invalid vectors never search and provider and database failures remain distinct', async () => {
  const never = supabase(() => assert.fail('invalid vector reached the database'));
  for (const bad of [[1], vector(0), vector(NaN), vector(Infinity), vector('1'), vector(1e100), Array(768)]) {
    assert.equal(isDocumentEmbedding(bad), false);
    const result = await retrieveDocumentEvidence({ supabase: never, scope,
      embed: async () => ({ success: true, values: bad }) });
    assert.equal(result.status, 'embedding_unavailable');
  }
  for (const [response, status] of [
    [{ error: { message: 'private db error' } }, 'retrieval_unavailable'],
    [{ data: { status: 'no_relevant_evidence', items: [] } }, 'no_relevant_evidence'],
    [{ data: { status: 'scope_unavailable' } }, 'scope_unavailable'],
    [{ data: { status: 'selected_not_indexed' } }, 'selected_not_indexed'],
    [{ data: { status: 'evidence', items: [row({ document_id: roomId })] } }, 'retrieval_unavailable'],
  ]) {
    assert.deepEqual(await retrieveDocumentEvidence({ supabase: supabase(() => response), scope,
      embed: async () => ({ success: true, values: vector(1) }) }), { status });
  }
  assert.deepEqual(await checkRetrievalScope(supabase(() => ({ data: { status: 'no_documents' } })), scope),
    { status: 'no_documents' });
});

test('context keeps full spans, rejects duplicate and heavily overlapping chunks, and preserves null page metadata', () => {
  const head = row({ content: 'X'.repeat(100), source_end: 100 });
  const unique = row({ content: 'Independent text', document_id: second, page_number: null,
    source_start: null, source_end: null });
  const candidates = [head, row({ ...head, document_id: second, content: 'x'.repeat(100) }),
    row({ content: 'Y'.repeat(100), source_start: 49, source_end: 149 }), unique];
  const result = packEvidence(candidates, 5, 240);
  assert.equal(result.length, 2);
  assert.equal(result[0].content, head.content);
  assert.equal(result[1].pageNumber, null);
  assert.equal(result[1].sourceStart, null);
  assert.ok(result.map(evidenceBlock).join('\n\n---\n\n').length <= 240);
  assert.equal(packEvidence(candidates, 1).length, 1);
  assert.deepEqual(packEvidence(candidates, 5, 10), []);
});

test('synthetic ranking corpus meets the Phase 5C targets with deterministic vectors', (t) => {
  // In-memory reference for the documented SQL policy; local database suite runs the same corpus on pgvector.
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const results = queries.map((question) => {
    const items = corpus.filter(({ scope, key }) => scope === (question.room ? 'room' : 'personal') &&
      (!question.selected || question.selected.includes(key))).flatMap(({ key, passages }) =>
      passages.map(([content, v], index) => row({ document_id: key, chunk_id: key + ':' + index,
        content, chunk_index: index, similarity: Math.min(1, dot(v, question.query) /
          Math.sqrt(dot(v, v) * dot(question.query, question.query))) })));
    items.sort((a, b) => b.similarity - a.similarity || a.document_id.localeCompare(b.document_id) ||
      a.chunk_index - b.chunk_index);
    return { ...question, ranked: packEvidence(items.filter(({ similarity }) => similarity >= .55), 5)
      .map(({ chunkId }) => chunkId) };
  });
  const result = measure(results);
  assert.deepEqual(result, { recallAt5: 1, precisionAt5: .25, mrr: 1,
    unanswerableWithEvidence: 0, unauthorized: 0, selectedViolations: 0, deletedOrUnfinished: 0 });
  t.diagnostic(JSON.stringify(result));
});
