import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';

import { MAX_BYTES, MAX_PAGES, MAX_CHARACTERS, MAX_CHUNKS } from './limits.mjs';

export class ExtractionError extends Error {}

const CHUNK_SIZE = 1200;
const OVERLAP = 100;

export async function extractDocument(bytes, mime) {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new ExtractionError('Select a non-empty file of at most 10 MiB.');
  if (mime === 'text/plain') {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new ExtractionError('Plain text files must be valid UTF-8.');
    }
    if (/[\x00-\x08\x0b\x0e-\x1f\x7f]/u.test(text) || text.trimStart().startsWith('%PDF-')) throw new ExtractionError('Select a plain UTF-8 text file.');
    if (text.length > MAX_CHARACTERS * 2) throw new ExtractionError('The document exceeds 20,000 extracted characters. Split it before uploading.');
    return chunkPages([text.replace(/\r\n?/g, '\n').trim()], null);
  }
  if (mime !== 'application/pdf' || new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
    throw new ExtractionError('The file does not have a valid PDF signature.');
  }

  let pdf;
  const pages = [];
  let total = 0;
  try {
    // PDF.js can transfer the parser input's backing buffer to its worker.
    const parserBytes = new Uint8Array(bytes);
    pdf = await getDocumentProxy(parserBytes, { stopAtErrors: true, isEvalSupported: false, verbosity: 0 });
    if (pdf.numPages > MAX_PAGES) throw new ExtractionError('page_limit');
    if ((await pdf.getMetadata()).info?.EncryptFilterName) throw new ExtractionError('encrypted');
    const { OPS } = await getResolvedPDFJS();
    const imageOps = new Set(Object.entries(OPS).filter(([name]) => /^paint.*Image/.test(name)).map(([, id]) => id));
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      const text = items.map(({ str = '', hasEOL }) => str + (hasEOL ? '\n' : '')).join('').trim();
      if (text.replace(/\s/gu, '').length < 12 && (await page.getOperatorList()).fnArray.some((op) => imageOps.has(op))) {
        throw new ExtractionError('ocr_required');
      }
      if (text.length > MAX_CHARACTERS * 2) throw new ExtractionError('text_limit');
      total += Array.from(text).length;
      if (total > MAX_CHARACTERS) throw new ExtractionError('text_limit');
      pages.push(text);
      page.cleanup();
    }
  } catch (error) {
    if (error.name === 'PasswordException' || error.message === 'encrypted') throw new ExtractionError('Password-protected PDFs are unsupported. Upload an unlocked copy.');
    if (error.message === 'ocr_required') throw new ExtractionError('A PDF page contains images with insufficient extractable text. OCR is required.');
    if (error.message === 'page_limit') throw new ExtractionError('PDFs may contain at most 100 pages.');
    if (error.message === 'text_limit') throw new ExtractionError('The document exceeds 20,000 extracted characters. Split it before uploading.');
    throw new ExtractionError('This PDF is malformed or unsupported. Export a new PDF and try again.');
  } finally {
    await pdf?.destroy();
  }
  return chunkPages(pages, pages.length);
}

export function chunkPages(pages, pageCount) {
  const chunks = [];
  const pageLengths = [];
  let extractedCharacters = 0;
  for (const [index, text] of pages.entries()) {
    if (text.length > MAX_CHARACTERS * 2 || Array.from(text).length > MAX_CHARACTERS) {
      throw new ExtractionError('The document exceeds 20,000 extracted characters. Split it before uploading.');
    }
    const normalized = text.replace(/[^\S\n]+/gu, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    const characters = Array.from(normalized);
    pageLengths.push(characters.length);
    extractedCharacters += characters.length;
    if (extractedCharacters > MAX_CHARACTERS) {
      throw new ExtractionError('The document exceeds 20,000 extracted characters. Split it before uploading.');
    }
    for (let start = 0; start < characters.length;) {
      if (chunks.length >= MAX_CHUNKS) {
        throw new ExtractionError('The document requires more than 20 chunks. Split it before uploading.');
      }
      let end = Math.min(start + CHUNK_SIZE, characters.length);
      if (end < characters.length) {
        const window = characters.slice(start + 600, end).join('');
        const boundary = window.lastIndexOf('\n\n');
        const sentence = window.lastIndexOf('. ');
        const cut = boundary >= 0 ? boundary : sentence;
        if (cut >= 0) end = start + 600 + Array.from(window.slice(0, cut + 2)).length;
      }
      chunks.push({
        content: characters.slice(start, end).join(''),
        page: pageCount === null ? null : index + 1,
        start,
        end,
      });
      if (end === characters.length) break;
      start = end - OVERLAP;
    }
  }
  if (!chunks.length) throw new ExtractionError(pageCount === null ? 'The text file is empty.' : 'The PDF contains no extractable text. Scanned pages require OCR.');
  return { chunks, pageCount, pageLengths, extractedCharacters };
}
