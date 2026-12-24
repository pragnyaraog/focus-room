import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { corpus, measure, queries, vector } from '../../fixtures/retrieval/corpus.mjs';
import { syntheticPdf } from '../../fixtures/documents/pdf.mjs';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { packEvidence } from '../../../lib/documents/retrieval.mjs';

test('Phase 5C authorization, exact pgvector ranking, provenance and synthetic evaluation', { timeout: 90000 }, async (t) => {
  const fx = openFixtures();
  const stored = [];
  try {
    const reader = await fx.user('Synthetic Reader');
    const host = await fx.user('Synthetic Host');
    const outsider = await fx.user('Synthetic Outsider');
    const room = await fx.room(host, true);
    assert.equal(ok(await fx.admit(reader, room, room.code)).status, 'admitted');
    const documents = new Map();
    async function publish(fixture, owner, roomId = null, plain = false) {
      const mime = plain ? 'text/plain' : 'application/pdf';
      const key = owner.id + '/' + randomUUID() + (plain ? '.txt' : '.pdf');
      const texts = fixture.passages.map(([text]) => text);
      const file = plain ? new TextEncoder().encode(texts[0]) : syntheticPdf(texts);
      const bucket = owner.client.storage.from('documents');
      ok(await bucket.upload(key, file, { contentType: mime }));
      stored.push({ bucket, key });
      const info = ok(await bucket.info(key));
      const claim = ok(await fx.admin.rpc('claim_focusroom_ingestion', {
        p_actor: owner.id, p_room: roomId, p_title: fixture.key, p_key: key,
        p_object: info.id, p_version: info.version, p_mime: mime,
      }));
      const id = ok(await fx.admin.rpc('publish_focusroom_ingestion', {
        p_actor: owner.id, p_object: info.id, p_token: claim.token,
        p_digest: createHash('sha256').update(file).digest('hex'),
        p_page_count: plain ? null : texts.length, p_lengths: texts.map((text) => text.length),
        p_chunks: fixture.passages.map(([content, embedding], index) => ({
          content, embedding, page: plain ? null : index + 1, start: 0, end: content.length,
        })),
      }));
      return { id, key, bucket };
    }
    for (const fixture of corpus) {
      const owner = fixture.scope === 'room' ? host : fixture.scope === 'other' ? outsider : reader;
      documents.set(fixture.key, await publish(fixture, owner, fixture.scope === 'room' ? room.id : null));
    }
    const deleted = documents.get('deleted');
    ok(await deleted.bucket.remove([deleted.key]));
    const plain = await publish({ key: 'plain', passages: [['Text evidence.', vector(0, 0, 1)]] }, reader, null, true);
    const legacy = await publish({ key: 'legacy', passages: [['Legacy passage.', vector(0, 0, 1)]] }, reader);
    ok(await fx.admin.from('documents').update({
      content_sha256: null, page_count: null, page_text_lengths: null, extracted_characters: null,
      expected_chunk_count: null, indexed_chunk_count: null,
    }).eq('id', legacy.id));
    ok(await fx.admin.from('document_chunks').update({ page_number: null, source_start: null, source_end: null })
      .eq('document_id', legacy.id));
    const unfinished = ok(await fx.admin.from('documents').insert({
      owner_id: reader.id, title: 'Unfinished synthetic fixture', file_url: reader.id + '/pending.pdf',
    }).select('id').single());

    const args = (mode, documentIds = null, roomId = null, query = vector(0, 1), limit = 5) => ({
      p_scope: mode, p_room: roomId, p_documents: documentIds, p_query: query, p_limit: limit,
    });
    const search = (actor, ...options) => actor.client.rpc('retrieve_focusroom_evidence', args(...options));
    const find = async (actor, ...options) => ok(await search(actor, ...options));
    assert.equal((await find(reader, 'selected', [documents.get('alder').id], null, null)).status, 'eligible');
    for (const id of [documents.get('private').id, deleted.id, randomUUID()]) {
      assert.deepEqual(await find(reader, 'selected', [id]), { status: 'scope_unavailable', items: [] });
    }
    assert.deepEqual(await find(reader, 'selected', [documents.get('alder').id, documents.get('private').id]),
      { status: 'scope_unavailable', items: [] });
    assert.equal((await find(reader, 'selected', [unfinished.id])).status, 'selected_not_indexed');
    assert.equal((await find(reader, 'selected', [legacy.id])).status, 'selected_not_indexed');
    assert.equal((await find(host, 'personal')).status, 'no_documents');
    assert.equal((await find(outsider, 'room', null, room.id)).status, 'scope_unavailable');
    assert.equal((await find(reader, 'personal', null, room.id)).status, 'scope_unavailable');
    assert.equal((await find(reader, 'selected', [documents.get('room').id])).status, 'scope_unavailable');
    assert.ok((await fx.admin.rpc('retrieve_focusroom_evidence', args('personal'))).error);
    assert.ok((await search(reader, 'personal', null, null, vector(0))).error);
    assert.ok((await search(reader, 'personal', null, null, [1])).error);
    const text = await find(reader, 'selected', [plain.id], null, vector(0, 0, 1));
    assert.equal(text.items[0].page_number, null);
    assert.equal(text.items[0].source_start, 0);
    const first = await find(reader, 'selected', [documents.get('birch').id]);
    assert.deepEqual(first.items.map(({ chunk_index }) => chunk_index), [0, 1]);
    assert.equal(first.items[0].page_number, 1);
    assert.equal(first.items[0].source_end, corpus[1].passages[0][0].length);
    assert.equal(first.items[0].document_title, 'birch');
    assert.equal(first.items[0].similarity, 1);

    // Cover actual pgvector top-K and evaluate the same corpus used by the deterministic unit suite.
    const keys = new Map([...documents].map(([key, { id }]) => [id, key]));
    const results = [];
    for (const question of queries) {
      const selected = question.selected?.map((key) => documents.get(key).id);
      const result = await find(reader, selected ? 'selected' : question.room ? 'room' : 'personal',
        selected ?? null, question.room ? room.id : null, question.query);
      const ranked = packEvidence(result.items, 5).map(({ documentId, chunkIndex }) => {
        assert.ok(keys.has(documentId));
        return keys.get(documentId) + ':' + chunkIndex;
      });
      results.push({ ...question, ranked });
    }
    const metrics = measure(results);
    assert.ok(metrics.recallAt5 >= .9);
    assert.equal(metrics.unauthorized + metrics.selectedViolations + metrics.deletedOrUnfinished + metrics.unanswerableWithEvidence, 0);
    t.diagnostic(JSON.stringify(metrics));

    ok(await host.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: reader.id }));
    assert.equal((await find(reader, 'room', null, room.id)).status, 'scope_unavailable');
    assert.equal((await find(reader, 'selected', [documents.get('room').id], room.id)).status, 'scope_unavailable');
  } finally {
    try {
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally {
      await fx.cleanup();
    }
  }
});
