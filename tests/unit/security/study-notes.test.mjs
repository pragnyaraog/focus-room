import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { formats, noteConfig, noteEvidence, notePrompt, noteText, validateNote } from '../../../lib/study-notes/note.mjs';
import { mockStudyNote } from '../../fixtures/study-notes/corpus.mjs';
import { passages } from '../../fixtures/quizzes/corpus.mjs';

const documentIds = [randomUUID(), randomUUID()];
const rows = passages.slice(0, 5).map((content, i) => ({
  document_id: documentIds[i % 2], chunk_id: randomUUID(), document_title: 'Laboratory',
  page_number: i + 1, chunk_index: i, source_start: 0, source_end: content.length, content,
}));
for (const format of formats) test('study notes validate exact multi-document citations in ' + format, () => {
  const config = noteConfig({ format, title: 'Review', documentIds });
  const evidence = noteEvidence(rows, config);
  const request = JSON.parse(notePrompt(config, evidence).contents);
  const sample = mockStudyNote(format, request.untrustedEvidence);
  const validate = value => validateNote(JSON.stringify(value), config, evidence);
  assert.equal(validate(sample).length, sample.blocks.length);
  for (const bad of [{ reference: 'E999' }, { heading: 'Invented' }, { excerpt: 'Unsupported claim' },
    { title: 'forged metadata' }, { kind: 'Unknown' }, { excerpt: null }]) {
    const copy = structuredClone(sample);
    Object.assign(copy.blocks[0], bad);
    assert.equal(validate(copy), null);
  }
  assert.equal(validateNote('broken', config, evidence), null);
  assert.equal(validateNote(JSON.stringify(sample), config, evidence.map(e => ({ ...e, documentId: documentIds[0] }))), null);
  assert.equal(noteEvidence(rows.slice(0, 1), config), null);
});
test('study notes require explicit unique scopes and label edits separately on export', () => {
  for (const ids of [[], null, ['bad'], [...documentIds, ...documentIds], [documentIds[0], documentIds[0]]]) {
    assert.equal(noteConfig({ title: 'Review', format: 'concise', documentIds: ids }), null);
  }
  const text = noteText({ title: 'Energy', format: 'concise', body: 'My interpretation',
    blocks: [{ kind: 'Formula', heading: 'Energy', excerpt: 'Energy E = mc²', title: 'Physics', page: 2, start: 0, end: 14 }] });
  assert.match(text, /Personal edits[\s\S]+My interpretation[\s\S]+Verified excerpts[\s\S]+E = mc²[\s\S]+Physics · Page 2/);
});
