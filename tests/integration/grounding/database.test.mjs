import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { fingerprint, publishFixture } from '../../fixtures/grounding/documents.mjs';

test('Phase 5D atomic citation publication, regeneration and current authorization', { timeout: 90000 }, async () => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Synthetic citation owner');
    const member = await fx.user('Synthetic citation member');
    const stranger = await fx.user('Synthetic citation stranger');
    const room = await fx.room(owner, true);
    assert.equal(ok(await fx.admit(member, room, room.code)).status, 'admitted');
    const pdf = await publishFixture(fx, owner, stored);
    const plain = await publishFixture(fx, owner, stored, { plain: true, content: 'Cobalt is the reference tile.' });
    const roomSource = await publishFixture(fx, owner, stored, { roomId: room.id });

    async function thread(actor, roomId = null) {
      return ok(await actor.client.from('doubt_sessions').insert({
        user_id: actor.id, room_id: roomId, title: 'Synthetic thread',
      }).select('id').single()).id;
    }
    async function question(actor, sessionId, documentIds) {
      return ok(await actor.client.from('doubt_messages').insert({
        session_id: sessionId, sender: 'user', content: 'What is stated in the source?', retrieval_document_ids: documentIds,
      }).select('id').single()).id;
    }
    function input(actor, questionId, source, overrides = {}) {
      return {
        p_actor: actor.id, p_aal: 'aal1', p_question: questionId, p_room: null,
        p_evidence: [{ chunk_id: source.chunkId, digest: fingerprint(source.content) }],
        p_sections: [{ kind: 'document', text: source.content, chunk_id: source.chunkId }],
        ...overrides,
      };
    }
    const publish = (args) => fx.admin.rpc('publish_focusroom_answer', args);
    const read = async (actor, answer, position = 1) => ok(await actor.client.rpc('read_focusroom_citation', {
      p_message: answer.id, p_revision: answer.answer_revision, p_position: position,
    }));
    const unavailable = { status: 'unavailable' };

    const session = await thread(owner);
    const selected = await question(owner, session, [pdf.documentId]);
    const params = input(owner, selected, pdf);
    assert.ok((await owner.client.rpc('publish_focusroom_answer', params)).error);
    assert.ok((await owner.client.from('doubt_messages').insert({
      session_id: session, sender: 'user', content: 'Synthetic forged citation',
      grounding: 'document_grounded', citation_count: 1, reply_to_id: selected, answer_revision: randomUUID(),
    })).error);
    assert.ok((await fx.admin.from('doubt_messages').insert({
      session_id: session, sender: 'ai', content: 'Synthetic partial citation',
      grounding: 'document_grounded', citation_count: 1, reply_to_id: selected, answer_revision: randomUUID(),
    })).error);
    for (const invalid of [
      { ...params, p_evidence: [] },
      { ...params, p_evidence: [{ chunk_id: pdf.chunkId, digest: fingerprint('wrong digest') }] },
      { ...params, p_sections: [{ ...params.p_sections[0], text: 'Unsupported text.' }] },
      input(owner, selected, plain),
      { ...params, p_sections: [params.p_sections[0], params.p_sections[0]] },
    ]) assert.ok((await publish(invalid)).error);
    assert.deepEqual(ok(await owner.client.from('doubt_messages').select('id')
      .eq('session_id', session).eq('sender', 'ai')), []);

    const first = ok(await publish(params));
    assert.equal(first.grounding, 'document_grounded');
    assert.equal(first.reply_to_id, selected);
    assert.equal(first.citation_count, 1);
    assert.match(first.content, /\[\[1\]\]/);
    const saved = ok(await owner.client.from('doubt_messages').select('grounding,citation_count,answer_revision')
      .eq('id', first.id).single());
    assert.equal(saved.answer_revision, first.answer_revision);
    assert.equal(saved.citation_count, 1);
    assert.deepEqual(await read(owner, first), {
      status: 'available', title: pdf.title, pageNumber: 1, chunkIndex: 0, excerpt: pdf.content,
    });
    assert.deepEqual(await read(member, first), unavailable);
    assert.deepEqual(await read(stranger, first), unavailable);
    assert.deepEqual(await read(owner, first, 2), unavailable);

    const otherThread = await thread(owner);
    const otherQuestion = await question(owner, otherThread, null);
    assert.ok((await publish({ ...params, p_question: otherQuestion, p_replace: first.id })).error);
    assert.ok((await publish({
      ...params, p_replace: first.id, p_sections: [{ ...params.p_sections[0], text: 'bad quote' }],
    })).error);
    assert.equal((await read(owner, first)).status, 'available');

    const regenerated = ok(await publish({ ...params, p_replace: first.id,
      p_sections: [{ ...params.p_sections[0], text: '17 minutes before calibration.' }],
    }));
    assert.equal(regenerated.id, first.id);
    assert.notEqual(regenerated.answer_revision, first.answer_revision);
    assert.deepEqual(regenerated.retrieval_document_ids, [pdf.documentId]);
    assert.deepEqual(await read(owner, first), unavailable);
    assert.equal((await read(owner, regenerated)).excerpt, '17 minutes before calibration.');

    const collection = ok(await publish(input(owner, otherQuestion, plain, {
      p_sections: [{ kind: 'general', text: 'General explanation.' },
        { kind: 'document', text: plain.content, chunk_id: plain.chunkId }],
    })));
    assert.equal(collection.grounding, 'partially_grounded');
    assert.equal((await read(owner, collection)).pageNumber, null);
    const legacy = ok(await fx.admin.from('doubt_messages').insert({
      session_id: otherThread, sender: 'ai', content: 'Legacy answer.',
    }).select('id,grounding,citation_count').single());
    assert.deepEqual({ ...legacy, id: undefined }, { id: undefined, grounding: null, citation_count: 0 });

    const roomThread = await thread(member, room.id);
    const roomQuestion = await question(member, roomThread, [roomSource.documentId]);
    const roomInput = input(member, roomQuestion, roomSource, { p_room: room.id });
    const roomAnswer = ok(await publish(roomInput));
    assert.equal((await read(member, roomAnswer)).status, 'available');
    assert.deepEqual(await read(owner, roomAnswer), unavailable);
    ok(await owner.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: member.id }));
    assert.deepEqual(await read(member, roomAnswer), unavailable);
    assert.equal((await publish(roomInput)).error?.code, '42501');

    ok(await pdf.bucket.remove([pdf.key]));
    assert.deepEqual(await read(owner, regenerated), unavailable);
    assert.equal((await publish({ ...params, p_replace: regenerated.id })).error?.code, '42501');
    ok(await pdf.bucket.upload(pdf.key, pdf.bytes, { contentType: pdf.mime }));
    assert.deepEqual(await read(owner, regenerated), unavailable);
    ok(await fx.admin.from('document_chunks').delete().eq('id', plain.chunkId));
    assert.deepEqual(await read(owner, collection), unavailable);
    ok(await fx.admin.from('documents').delete().eq('id', pdf.documentId));
    assert.deepEqual(await read(owner, regenerated), unavailable);
  } finally {
    try {
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
