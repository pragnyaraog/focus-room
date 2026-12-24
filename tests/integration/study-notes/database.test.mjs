import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { fingerprint } from '../../fixtures/grounding/documents.mjs';
import { quizDocument } from '../../fixtures/quizzes/documents.mjs';
import { totp } from '../auth/totp-fixture.mjs';


test('private study notes enforce scope, citations, replay, edits, MFA and revocation', { timeout: 90000 }, async () => {
  const fx = openFixtures();
  const stored = [];
  try {
    const owner = await fx.user('Synthetic note owner');
    const other = await fx.user('Synthetic note outsider');
    const source = await quizDocument(fx, owner, stored);
    const prepare = (actor, id) => actor.client.rpc('prepare_focusroom_quiz', { p_documents: [id] });
    assert.equal(ok(await prepare(other, source.id)).status, 'scope_unavailable');
    const unfinished = ok(await fx.admin.from('documents').insert({
      owner_id: owner.id, title: 'Synthetic unfinished note source', file_url: owner.id + '/pending.pdf',
    }).select('id').single());
    assert.equal(ok(await prepare(owner, unfinished.id)).status, 'selected_not_indexed');
    const rows = ok(await prepare(owner, source.id)).items;
    const blocks = rows.slice(0, 3).map((row, i) => ({
      chunk_id: row.chunk_id, kind: ['Explanation','Key concept','Revision point'][i],
      heading: row.content.split('.')[0], excerpt: row.content,
    }));
    const snapshots = rows.map((row) => ({
      chunk_id: row.chunk_id, object_id: row.object_id, object_version: row.object_version,
      page_number: row.page_number, chunk_index: row.chunk_index, source_start: row.source_start,
      source_end: row.source_end, digest: fingerprint(row.content),
    }));
    const request = randomUUID();
    const claim = (id) => fx.admin.rpc('claim_focusroom_study_note', { p_actor: owner.id, p_request: id });
    const claims = (await Promise.all([claim(request), claim(request)])).map(ok);
    assert.equal(claims.filter((entry) => entry.claim).length, 1);
    const args = { p_actor: owner.id, p_aal: 'aal1', p_request: request, p_claim: claims.find((row) => row.claim).claim,
      p_title: 'Laboratory review', p_format: 'concise', p_documents: [source.id], p_blocks: blocks, p_sources: snapshots };
    const publish = changes => fx.admin.rpc('publish_focusroom_study_note', { ...args, ...changes });
    const workspace = async (user, action, id, params) => ok(await user.client.rpc('focusroom_study_notes',
      { p_action: action, p_id: id, ...params }));
    assert.ok((await owner.client.rpc('publish_focusroom_study_note', args)).error);
    assert.ok((await publish({ p_aal: 'invalid' })).error);
    assert.ok((await publish({ p_sources: snapshots.map(s => ({ ...s, digest: 'forged' })) })).error);
    assert.ok((await publish({ p_blocks: blocks.map(b => ({ ...b, excerpt: b.heading + ' fabricated statement' })) })).error);
    const id = ok(await publish());
    assert.equal(ok(await claim(request)).noteId, id);
    assert.deepEqual(ok(await owner.client.from('notes').select('id').eq('id', id)), []);
    for (const action of ['open','save','delete']) {
      assert.deepEqual(await workspace(other, action, id), { status: 'unavailable' });
    }
    assert.deepEqual((await workspace(other, 'library')).notes, []);
    const original = (await workspace(owner, 'open', id)).note;
    assert.equal(original.blocks[0].title, source.title);
    assert.equal(original.blocks[0].page, 1);
    const edit = { p_revision: 0, p_title: 'Renamed', p_body: 'Personal correction' };
    const edited = (await workspace(owner, 'save', id, edit)).note;
    assert.equal(edited.body, edit.p_body);
    assert.deepEqual(edited.blocks, original.blocks);
    assert.equal((await workspace(owner, 'save', id, edit)).status, 'stale');
    const next = randomUUID();
    const token = ok(await claim(next)).claim;
    ok(await source.bucket.remove([source.key]));
    assert.equal((await publish({ p_request: next, p_claim: token })).error?.code, '42501');
    assert.deepEqual(await workspace(owner, 'open', id), { status: 'unavailable' });
    assert.deepEqual((await workspace(owner, 'library')).notes, [{ id, revision: 1, unavailable: true }]);
    assert.equal((await workspace(owner, 'delete', id, { p_revision: 1 })).status, 'ok');
    assert.deepEqual((await workspace(owner, 'library')).notes, []);
    const factor = ok(await owner.client.auth.mfa.enroll({ factorType: 'totp' }));
    ok(await owner.client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));
    assert.equal((await workspace(owner, 'library')).status, 'ok');
    ok(await owner.client.auth.signInWithPassword({ email: owner.email, password: owner.password }));
    assert.deepEqual(await workspace(owner, 'library'), { status: 'unavailable' });
  } finally {
    try {
      for (const { bucket, key } of stored) ok(await bucket.remove([key]));
    } finally { await fx.cleanup(); }
  }
});
