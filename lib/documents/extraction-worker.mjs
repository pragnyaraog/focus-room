import { parentPort, workerData } from 'node:worker_threads';
import { extractDocument, ExtractionError } from './extraction.mjs';

try {
  parentPort.postMessage({ extraction: await extractDocument(workerData.bytes, workerData.mime) });
} catch (error) {
  parentPort.postMessage({ error: error instanceof ExtractionError ? error.message : 'Document extraction failed. Try another file.' });
}
