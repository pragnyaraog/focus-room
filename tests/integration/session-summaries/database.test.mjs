import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';
import { totp } from '../auth/totp-fixture.mjs';

test('session scope, cutoffs, provenance, board revisions, MFA and membership revocation', { timeout: 90000 }, async () => {
  const fx = openFixtures();
  try {
    const host = await fx.user('Summary host');
    const member = await fx.user('Summary reader');
    const outsider = await fx.user('Summary outsider');
    const room = await fx.room(host, true);
    assert.equal(ok(await fx.admit(member, room, room.code)).status, 'admitted');
    const send = async content => ok(await host.client.from('room_messages').insert({
      room_id: room.id, sender_id: host.id, type: 'text', content,
    }).select('id').single()).id;
    await send('Before the session');
    const session = ok(await member.client.from('study_sessions').insert({
      user_id: member.id, room_id: room.id, topic: 'Series circuits',
    }).select('id').single()).id;
    const read = async (user, action, id = room.id) => ok(await user.client.rpc('focusroom_session_summaries',
      { p_action: action, p_session: session, p_room: id }));
    const denied = { status: 'unavailable' };
    assert.deepEqual(await read(member, 'prepare'), denied);
    ok(await member.client.rpc('focusroom_room_connect', {
      p_room: room.id, p_connection: randomUUID(), p_media: false, p_mic: false,
      p_camera: false, p_presenting: false, p_board_revision: -1,
    }));
    assert.deepEqual((await read(member, 'prepare')).source.messages, []);
    const message = await send('Current is the same throughout a series circuit.');
    const draw = { p_room: room.id, p_action: 'draw', p_id: randomUUID(),
      p_stroke: { epoch: 0, points: [[0.1,0.2],[0.3,0.4]], width: 3, color: '#ffffff', erase: false } };
    ok(await member.client.rpc('focusroom_room_board', draw));
    const source = (await read(member, 'prepare')).source;
    assert.deepEqual(source.messages.map(row => row.id), [message]);
    assert.equal(source.board.pen, 1);
    assert.equal(source.topic, 'Series circuits');
    assert.deepEqual(await read(member, 'prepare', randomUUID()), denied);
    for (const other of [host, outsider]) assert.deepEqual(await read(other, 'prepare'), denied);
    const args = { p_actor: member.id, p_aal: 'aal1', p_session: session, p_until: source.until,
      p_live: source.live, p_board: source.board, p_fingerprint: source.fingerprint,
      p_picks: [{ id: message, kind: 'concept', start: 0, length: 7 }] };
    const publish = changes => fx.admin.rpc('publish_focusroom_session_summary', { ...args, ...changes });
    assert.ok((await member.client.rpc('publish_focusroom_session_summary', args)).error);
    assert.ok((await member.client.schema('focusroom_security').from('session_summaries').select('*')).error);
    assert.equal((await publish({ p_fingerprint: 'forged' })).error?.code, '42501');
    assert.equal((await publish({ p_picks: [{ id: randomUUID(), kind: 'concept', start: 0, length: 7 }] })).error?.code, '22023');
    assert.equal((await publish({ p_aal: 'bad' })).error?.code, '42501');
    const id = ok(await publish());
    assert.equal(ok(await publish()), id);
    assert.equal((await read(member, 'open')).source.board.strokes.length, 1);
    assert.deepEqual(await read(host, 'open'), denied);
    ok(await member.client.rpc('focusroom_room_board', { ...draw, p_action: 'undo', p_stroke: null }));
    assert.equal((await publish()).error?.code, '42501');
    const ended = ok(await member.client.rpc('finish_focusroom_session', { p_session: session }));
    await send('Outside the finished session');
    const stored = (await read(member, 'open')).source;
    assert.equal(stored.board.strokes, null);
    assert.equal(stored.messages.length, 1);
    const finished = (await read(member, 'prepare')).source;
    assert.equal(finished.live, false);
    assert.equal(finished.seconds, ended.duration_seconds);
    assert.equal(finished.board, null);
    assert.deepEqual(finished.messages.map(row => row.id), [message]);
    const finalArgs = { p_until: finished.until, p_board: null, p_live: false, p_fingerprint: finished.fingerprint };
    assert.equal(ok(await publish(finalArgs)), id);
    const factor = ok(await member.client.auth.mfa.enroll({ factorType: 'totp' }));
    ok(await member.client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));
    assert.equal((await read(member, 'open')).status, 'ok');
    assert.equal((await publish(finalArgs)).error?.code, '42501');
    ok(await member.client.auth.signInWithPassword({ email: member.email, password: member.password }));
    assert.deepEqual(await read(member, 'open'), denied);
    ok(await host.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: member.id }));
    assert.equal((await publish({ ...finalArgs, p_aal: 'aal2' })).error?.code, '42501');
    ok(await host.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'close' }));
  } finally { await fx.cleanup(); }
});
