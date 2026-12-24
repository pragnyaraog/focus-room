import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { MAX_CHUNKS } from './limits.mjs';
import { measured } from '../gemini/runtime.mjs';
import { isDocumentEmbedding } from './embeddings.mjs';

export class IngestionError extends Error {}

let activeWorkers = 0;

export async function extractInWorker(bytes, mime, signal) {
  signal.throwIfAborted();
  if (activeWorkers >= 2) throw new IngestionError('Document processing is busy. Retry the same upload shortly.');
  const worker = new Worker(join(process.cwd(), 'lib/documents/extraction-worker.mjs'), {
    workerData: { bytes, mime },
    resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16 },
  });
  activeWorkers++;
  let abort;
  try {
    const result = await new Promise((resolve, reject) => {
      abort = () => reject(new IngestionError('Document extraction timed out. Try a smaller file.'));
      signal.addEventListener('abort', abort, { once: true });
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => reject(new Error('Extraction worker exited.')));
    });
    if (result.error) throw new IngestionError(result.error);
    return result.extraction;
  } finally {
    signal.removeEventListener('abort', abort);
    try { await worker.terminate(); }
    finally { activeWorkers--; }
  }
}

export async function indexExtraction({ bytes, mime, signal, reserve, embed, publish, extract = extractInWorker }) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(10000)]);
  const extraction = await measured('extract', deadline, () => extract(bytes, mime, deadline));
  if (!Array.isArray(extraction?.chunks) || !extraction.chunks.length || extraction.chunks.length > MAX_CHUNKS ||
      extraction.chunks.some(c => typeof c?.content !== 'string' || !c.content.trim() || [...c.content].length > 1200)) {
    throw new IngestionError('Invalid document extraction. Try a smaller file.');
  }
  signal.throwIfAborted();
  await reserve(extraction.chunks.length);
  const chunks = [];
  // One request in flight. Each call must return exactly one valid vector.
  for (const chunk of extraction.chunks) {
    signal.throwIfAborted();
    const result = await embed(chunk.content, AbortSignal.any([signal, AbortSignal.timeout(8000)]));
    if (!result.success) throw new IngestionError(result.reason || 'Embedding failed. Retry the same upload.');
    const vector = result.values;
    if (!isDocumentEmbedding(vector)) {
      throw new IngestionError('The embedding provider returned an invalid vector. Retry the same upload.');
    }
    chunks.push({ ...chunk, embedding: vector });
  }
  signal.throwIfAborted();
  const documentId = await publish({
    p_digest: createHash('sha256').update(bytes).digest('hex'),
    p_page_count: extraction.pageCount,
    p_lengths: extraction.pageLengths,
    p_chunks: chunks,
  });
  return {
    documentId,
    chunksInserted: chunks.length,
    pageCount: extraction.pageCount,
    textPages: extraction.pageCount === null ? null : extraction.pageLengths.filter(Boolean).length,
    extractedCharacters: extraction.extractedCharacters,
  };
}
