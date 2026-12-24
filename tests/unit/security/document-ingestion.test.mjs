import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { extractDocument } from '../../../lib/documents/extraction.mjs';
import { extractInWorker, indexExtraction } from '../../../lib/documents/ingestion.mjs';
import { syntheticPdf } from '../../fixtures/documents/pdf.mjs';

const pdf = 'application/pdf';
const vector = [1, ...Array(767).fill(0)];
const makeInput = (overrides = {}) => ({
  bytes: syntheticPdf(['A complete first page.', 'A complete second page.']),
  mime: pdf,
  signal: AbortSignal.timeout(10000),
  extract: extractDocument,
  reserve: async () => {},
  embed: async () => ({ success: true, values: vector }),
  publish: async () => 'test-id',
  ...overrides,
});

test('single-page PDF is parsed by the production worker', async () => {
  const result = await extractInWorker(syntheticPdf(['A single page.']), pdf, AbortSignal.timeout(10000));
  assert.equal(result.pageCount, 1);
  assert.deepEqual(result.chunks, [{ content: 'A single page.', page: 1, start: 0, end: 14 }]);
});

test('multi-page PDF preserves physical pages and blank coverage', async () => {
  const bytes = syntheticPdf(['First page.', '', 'Third page.']);
  const originalLength = bytes.byteLength;
  const originalDigest = createHash('sha256').update(bytes).digest('hex');
  const result = await extractDocument(bytes, pdf);
  assert.equal(bytes.byteLength, originalLength);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), originalDigest);
  assert.equal(result.pageCount, 3);
  assert.deepEqual(result.pageLengths, [11, 0, 11]);
  assert.deepEqual(result.chunks.map((chunk) => chunk.page), [1, 3]);
});

test('long PDF is fully represented and each overlap agrees with the original', async () => {
  const pages = Array.from({ length: 7 }, (_, page) => ('A paragraph sentence. '.repeat(90) + `End of page ${page}.`));
  const result = await extractDocument(syntheticPdf(pages), pdf);
  assert.ok(result.chunks.length > pages.length);
  for (const [index, page] of pages.entries()) {
    let rebuilt = '';
    for (const chunk of result.chunks.filter(({ page }) => page === index + 1)) {
      assert.ok(chunk.start <= rebuilt.length && chunk.end > rebuilt.length);
      assert.equal(chunk.content, page.slice(chunk.start, chunk.end));
      rebuilt += chunk.content.slice(rebuilt.length - chunk.start);
    }
    assert.equal(rebuilt, page);
  }
});

test('page, text, byte and chunk ceilings reject without truncating', async () => {
  await assert.rejects(extractDocument(syntheticPdf(Array(101).fill('Text.')), pdf), /100 pages/);
  await assert.rejects(extractDocument(new Uint8Array(10 * 1024 * 1024 + 1), pdf), /10 MiB/);
  await assert.rejects(extractDocument(new TextEncoder().encode('abc '.repeat(5100)), 'text/plain'), /20,000/);
  await assert.rejects(extractDocument(syntheticPdf(Array(21).fill('Short page.')), pdf), /20 chunks/);
});

test('empty, raster-only and mixed scanned PDFs do not become ready', async () => {
  for (const pages of [[''], ['RASTER_FIXTURE'], ['Selectable text.', 'RASTER_FIXTURE']]) {
    await assert.rejects(extractDocument(syntheticPdf(pages), pdf), /OCR/);
  }
});

test('corrupt PDF and non-PDF bytes are rejected', async () => {
  await assert.rejects(extractDocument(new TextEncoder().encode('%PDF-1.4\ninvalid'), pdf), /malformed/);
  await assert.rejects(extractDocument(new TextEncoder().encode('invalid'), pdf), /signature/);
});

test('provider failure after a valid embedding never invokes publication', async () => {
  let count = 0;
  await assert.rejects(indexExtraction(makeInput({
    embed: async () => ++count === 1 ? { success: true, values: vector } : { success: false, reason: 'rate limited' },
    publish: async () => assert.fail('partial publication'),
  })), /rate limited/);
  assert.equal(count, 2);
});

test('missing, incorrect, zero and non-finite vectors cannot publish', async () => {
  for (const values of [undefined, [1], Array(768).fill(0), [Infinity, ...vector.slice(1)], [1e100, ...vector.slice(1)]]) {
    await assert.rejects(indexExtraction(makeInput({
      embed: async () => ({ success: true, values }),
      publish: async () => assert.fail('invalid publication'),
    })), /invalid vector/);
  }
});

test('commit failure propagates and a complete commit receives all page and vector metadata', async () => {
  await assert.rejects(indexExtraction(makeInput({ publish: async () => { throw new Error('DB unavailable'); } })),
    /DB unavailable/);
  const input = makeInput();
  const originalDigest = createHash('sha256').update(input.bytes).digest('hex');
  const result = await indexExtraction({ ...input, publish: async (manifest) => {
    assert.equal(manifest.p_digest, originalDigest);
    assert.equal(manifest.p_page_count, 2);
    assert.deepEqual(manifest.p_lengths, [22, 23]);
    assert.deepEqual(manifest.p_chunks.map(({ page, embedding }) => [page, embedding.length]), [[1, 768], [2, 768]]);
    return 'committed-id';
  } });
  assert.equal(result.documentId, 'committed-id');
  assert.equal(result.chunksInserted, 2);
});

test('an operation timeout prevents publication even if the provider later returns a vector', async () => {
  const operation = new AbortController();
  await assert.rejects(indexExtraction(makeInput({
    signal: operation.signal,
    embed: async () => {
      operation.abort();
      return { success: true, values: vector };
    },
    publish: async () => assert.fail('aborted publication'),
  })), { name: 'AbortError' });
});

test('only validated chunks reserve units and refusal prevents provider work', async () => {
  const calls = [];
  const input = makeInput({
    reserve: async n => calls.push(n),
    embed: async () => { calls.push('embed'); return { success: true, values: vector }; },
  });
  await assert.rejects(indexExtraction({ ...input, mime: 'text/plain', bytes: Buffer.from('hi\x01binary') }), /UTF-8/);
  await assert.rejects(indexExtraction({ ...input, reserve: async () => { throw new Error('quota'); } }), /quota/);
  assert.deepEqual(calls, []);
  await indexExtraction(input);
  assert.deepEqual(calls, [2, 'embed', 'embed']);
});
