import { randomUUID } from 'node:crypto';
import { ok } from '../../integration/collaboration/fixtures.mjs';
import { fingerprint } from '../grounding/documents.mjs';
import { syntheticPdf } from '../documents/pdf.mjs';
import { passages } from './corpus.mjs';

export async function quizDocument(fx, owner, stored, title = 'Synthetic laboratory records') {
  const selected = passages.slice(0, 5);
  const bucket = owner.client.storage.from('documents');
  const key = owner.id + '/' + randomUUID() + '.pdf';
  const file = syntheticPdf(selected);
  const mime = 'application/pdf';
  ok(await bucket.upload(key, file, { contentType: mime }));
  stored.push({ key, bucket });
  const info = ok(await bucket.info(key));
  const claim = ok(await fx.admin.rpc('claim_focusroom_ingestion', {
    p_actor: owner.id, p_room: null, p_title: title, p_key: key,
    p_object: info.id, p_version: info.version, p_mime: mime,
  }));
  const id = ok(await fx.admin.rpc('publish_focusroom_ingestion', {
    p_actor: owner.id, p_object: info.id, p_token: claim.token, p_digest: fingerprint(file),
    p_page_count: selected.length, p_lengths: selected.map((text) => text.length),
    p_chunks: selected.map((content, index) => ({
      content, page: index + 1, start: 0, end: content.length, embedding: [1, ...Array(767).fill(0)],
    })),
  }));
  return { id, key, bucket, file, mime, title };
}
