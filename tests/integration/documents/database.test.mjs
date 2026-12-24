import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { syntheticPdf } from '../../fixtures/documents/pdf.mjs';
import { extractDocument } from '../../../lib/documents/extraction.mjs';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

test('ingestion claims, complete publication, provenance and recovery', { timeout: 60000 }, async () => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Ingestion owner');
    const outsider = await fx.user('Ingestion outsider');
    const mime = 'application/pdf';
    const bytes = syntheticPdf(['Synthetic passage.', '', 'Final passage.']);
    const extraction = await extractDocument(bytes, mime);
    const manifest = {
      p_digest: createHash('sha256').update(bytes).digest('hex'),
      p_page_count: extraction.pageCount,
      p_lengths: extraction.pageLengths,
      p_chunks: extraction.chunks.map((chunk) => ({ ...chunk, embedding: [1, ...Array(767).fill(0)] })),
    };
    const upload = async () => {
      const key = owner.id + '/' + randomUUID() + '.pdf';
      const bucket = owner.client.storage.from('documents');
      ok(await bucket.upload(key, bytes, { contentType: mime }));
      stored.push({ bucket, key });
      const info = ok(await bucket.info(key));
      return { p_actor: owner.id, p_room: null, p_title: 'Synthetic.pdf', p_key: key,
        p_object: info.id, p_version: info.version, p_mime: mime };
    };
    const claim = (args, client = fx.admin) => client.rpc('claim_focusroom_ingestion', args);
    const ownerKey = (args, token) => ({ p_actor: owner.id, p_object: args.p_object, p_token: token });
    const publish = (args, token, input = manifest) => fx.admin.rpc('publish_focusroom_ingestion',
      { ...ownerKey(args, token), ...input });
    const unfinished = (client) => client.rpc('list_focusroom_unfinished_uploads');
    const fail = (args, token) => fx.admin.rpc('fail_focusroom_ingestion', ownerKey(args, token));
    const source = await upload();
    assert.equal(ok(await unfinished(owner.client))[0].status, 'uploaded');
    assert.deepEqual(ok(await unfinished(outsider.client)), []);
    assert.ok((await claim(source, outsider.client)).error);
    assert.ok((await claim({ ...source, p_actor: outsider.id })).error);

    const claims = await Promise.all([claim(source), claim(source)]).then((results) => results.map(ok));
    assert.deepEqual(claims.map(({ status }) => status).sort(), ['busy', 'processing']);
    const first = claims.find(({ token }) => token).token;
    assert.ok((await publish(source, first, { ...manifest, p_chunks: manifest.p_chunks.slice(0, 1) })).error);
    assert.ok((await publish(source, first, { ...manifest, p_chunks: [
      manifest.p_chunks[0], { ...manifest.p_chunks[1], embedding: [1] },
    ] })).error);
    assert.deepEqual(ok(await fx.admin.from('documents').select('id').eq('source_object_id', source.p_object)), []);
    assert.equal(ok(await fail(source, first)), true);
    assert.equal(ok(await unfinished(owner.client))[0].status, 'failed');

    const second = ok(await claim(source)).token;
    assert.notEqual(first, second);
    assert.ok((await publish(source, first)).error);
    const documentId = ok(await publish(source, second));
    assert.equal(ok(await claim(source)).documentId, documentId);
    assert.equal(ok(await fail(source, second)), false);
    assert.deepEqual(ok(await unfinished(owner.client)), []);
    const doc = ok(await owner.client.from('documents')
      .select('page_count,page_text_lengths,expected_chunk_count,indexed_chunk_count').eq('id', documentId).single());
    assert.deepEqual(doc, { page_count: 3, page_text_lengths: manifest.p_lengths, expected_chunk_count: 2, indexed_chunk_count: 2 });
    const readChunks = (client) => client.from('document_chunks').select('page_number,source_start,source_end')
      .eq('document_id', documentId).order('chunk_index');
    assert.deepEqual(ok(await readChunks(owner.client)), manifest.p_chunks.map(({ page, start, end }) =>
      ({ page_number: page, source_start: start, source_end: end })));
    assert.deepEqual(ok(await readChunks(outsider.client)), []);

    const deleted = await upload();
    const deletionToken = ok(await claim(deleted)).token;
    assert.ok((await outsider.client.storage.from('documents').remove([deleted.p_key])).error ||
      ok(await unfinished(owner.client)).some(({ path }) => path === deleted.p_key));
    ok(await owner.client.storage.from('documents').remove([deleted.p_key]));
    assert.ok((await publish(deleted, deletionToken)).error);
    assert.ok((await claim(deleted)).error);

    ok(await owner.client.storage.from('documents').remove([source.p_key]));
    assert.deepEqual(ok(await readChunks(owner.client)), []);
    assert.deepEqual(ok(await owner.client.rpc('match_document_chunks', {
      query_embedding: manifest.p_chunks[0].embedding, match_document_ids: [documentId], match_count: 6,
    })), []);
  } finally {
    try {
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally {
      await fx.cleanup();
    }
  }
});
