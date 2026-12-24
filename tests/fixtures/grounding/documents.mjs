import { createHash, randomUUID } from 'node:crypto';
import { ok } from '../../integration/collaboration/fixtures.mjs';
import { syntheticPdf } from '../documents/pdf.mjs';

export const passage = 'Project Alder charges for 17 minutes before calibration.';
export const fingerprint = (text) => createHash('sha256').update(text).digest('hex');

export async function publishFixture(fx, owner, stored, { roomId = null, plain = false, content = passage } = {}) {
  const mime = plain ? 'text/plain' : 'application/pdf';
  const key = owner.id + '/' + randomUUID() + (plain ? '.txt' : '.pdf');
  const bytes = plain ? new TextEncoder().encode(content) : syntheticPdf([content]);
  const bucket = owner.client.storage.from('documents');
  ok(await bucket.upload(key, bytes, { contentType: mime }));
  stored.push({ bucket, key });
  const info = ok(await bucket.info(key));
  const title = plain ? 'Synthetic text notes' : 'Synthetic PDF source';
  const claim = ok(await fx.admin.rpc('claim_focusroom_ingestion', {
    p_actor: owner.id, p_room: roomId, p_title: title, p_key: key,
    p_object: info.id, p_version: info.version, p_mime: mime,
  }));
  const documentId = ok(await fx.admin.rpc('publish_focusroom_ingestion', {
    p_actor: owner.id, p_object: info.id, p_token: claim.token, p_digest: fingerprint(bytes),
    p_page_count: plain ? null : 1, p_lengths: [content.length],
    p_chunks: [{ content, embedding: [1, ...Array(767).fill(0)], page: plain ? null : 1, start: 0, end: content.length }],
  }));
  const chunk = ok(await owner.client.from('document_chunks').select('id').eq('document_id', documentId).single());
  return { documentId, chunkId: chunk.id, bucket, key, title, content, bytes, mime };
}
