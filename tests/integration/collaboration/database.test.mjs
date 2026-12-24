import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { totp } from '../auth/totp-fixture.mjs';
import { openFixtures, ok } from './fixtures.mjs';

function connect(user, room, connection, media = true) {
  return user.client.rpc('focusroom_room_connect', {
    p_room: room.id, p_connection: connection, p_media: media, p_mic: false,
    p_camera: false, p_presenting: false, p_board_revision: -1,
  });
}

function subscribe(client, topic, events) {
  let channel;
  const ready = new Promise((resolve, reject) => {
    channel = client.channel(topic, { config: { private: true, broadcast: { ack: true, self: true } } })
      .on('broadcast', { event: 'signal' }, ({ payload }) => events.push(payload))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') resolve();
        if (['CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) reject(new Error('Private collaboration topic unavailable'));
      });
  });
  return { channel, ready };
}

test('Phase 4 access, signals, media cap, board ordering, clock and revocation', { timeout: 90000 }, async () => {
  const fx = openFixtures();
  const sockets = [];
  try {
    const owner = await fx.user('Synthetic Host');
    const member = await fx.user('Synthetic Member');
    const other = await fx.user('Synthetic Other');
    const fourth = await fx.user('Synthetic Fourth');
    const fifth = await fx.user('Synthetic Fifth');
    const room = await fx.room(owner, true);
    assert.notEqual(ok(await fx.admit(member, room)).status, 'admitted');
    assert.equal(ok(await fx.admit(member, room, room.code)).status, 'admitted');
    for (const user of [fourth, fifth]) assert.equal(ok(await fx.admit(user, room, room.code)).status, 'admitted');

    const a = randomUUID(), b = randomUUID(), c = randomUUID();
    assert.ok((await connect(other, room, c)).error);
    assert.equal(ok(await connect(owner, room, a)).media, true);
    assert.equal(ok(await connect(member, room, b)).media, true);
    assert.ok((await connect(owner, room, randomUUID())).error);
    const fourthConnection = randomUUID(), fifthConnection = randomUUID();
    assert.equal(ok(await connect(fourth, room, fourthConnection)).media, true);
    assert.equal(ok(await connect(fifth, room, fifthConnection)).media, true);
    assert.equal(ok(await fx.admit(other, room, room.code)).status, 'admitted');
    assert.equal(ok(await connect(other, room, c)).media, false);
    const topic = 'focusroom-v4:signal:' + b;
    assert.equal(ok(await owner.client.rpc('focusroom_collaboration_topic', {
      p_topic: topic, p_extension: 'broadcast', p_write: false,
    })), false);
    assert.equal(ok(await member.client.rpc('focusroom_collaboration_topic', {
      p_topic: topic, p_extension: 'broadcast', p_write: true,
    })), false);
    const events = [];
    const recipient = subscribe(member.client, topic, events);
    sockets.push({ client: member.client, channel: recipient.channel });
    await recipient.ready;
    await recipient.channel.send({ type: 'broadcast', event: 'signal', payload: { from: a, malicious: true } });
    const marker = randomUUID();
    const args = { p_room: room.id, p_connection: a, p_to: b, p_signal: { kind: 'offer', sdp: marker } };
    assert.ok((await other.client.rpc('focusroom_room_signal', args)).error);
    ok(await owner.client.rpc('focusroom_room_signal', args));
    for (let i = 0; i < 35 && !events.some(({ signal }) => signal?.sdp === marker); i++) await delay(100);
    assert.ok(events.some(({ from, signal }) => from === a && signal?.sdp === marker));
    assert.equal(events.some(({ malicious }) => malicious), false);

    const factor = ok(await fifth.client.auth.mfa.enroll({ factorType: 'totp' }));
    ok(await fifth.client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) }));
    assert.ok((await owner.client.rpc('focusroom_room_signal', { ...args, p_to: fifthConnection })).error);
    ok(await owner.client.rpc('manage_focusroom', {
      p_room_id: room.id, p_action: 'role', p_member: fourth.id, p_role: 'moderator',
    }));
    assert.ok((await fourth.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'close' })).error);

    const stroke = { epoch: 0, points: [[0.1, 0.2], [0.2, 0.3]], width: 3, color: '#ffffff', erase: false };
    const draw = { p_room: room.id, p_action: 'draw', p_id: randomUUID(), p_stroke: stroke };
    const secondDraw = { ...draw, p_id: randomUUID() };
    const revisions = (await Promise.all([owner.client.rpc('focusroom_room_board', draw),
      member.client.rpc('focusroom_room_board', secondDraw)])).map(ok).sort();
    assert.deepEqual(revisions, [1, 2]);
    assert.equal(ok(await owner.client.rpc('focusroom_room_board', draw)), 2);
    assert.ok((await member.client.rpc('focusroom_room_board', { ...draw, p_action: 'undo' })).error);
    ok(await owner.client.rpc('focusroom_room_board', { ...draw, p_action: 'undo' }));
    assert.equal(ok(await connect(other, room, c, false)).board.strokes.find(({ id }) => id === draw.p_id).hidden, true);
    assert.ok((await member.client.rpc('focusroom_room_board', { ...draw, p_action: 'clear' })).error);

    const clock = { p_room: room.id, p_action: 'start', p_phase: 'focus', p_focus: 5, p_break: 1 };
    assert.ok((await member.client.rpc('focusroom_room_clock', clock)).error);
    ok(await owner.client.rpc('focusroom_room_clock', clock));
    const running = ok(await connect(member, room, b)).timer;
    assert.equal(running.state, 'running');
    assert.ok(new Date(running.deadline).getTime() > Date.now());
    ok(await owner.client.rpc('focusroom_room_clock', { ...clock, p_action: 'pause' }));
    assert.equal(ok(await connect(member, room, b)).timer.state, 'paused');

    ok(await owner.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: member.id }));
    assert.ok((await connect(member, room, b)).error);
    assert.ok((await owner.client.rpc('focusroom_room_signal', args)).error);
    ok(await owner.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'close' }));
    assert.ok((await connect(owner, room, a)).error);
  } finally {
    for (const { client, channel } of sockets) await client.removeChannel(channel);
    await fx.cleanup();
  }
});

test('two-user public admission, capacity, idempotent rejoin, friend presence and private invitations', { timeout: 60000 }, async () => {
  const fx = openFixtures();
  try {
    const owner = await fx.user('Synthetic Room Owner');
    const friend = await fx.user('Synthetic Room Friend');
    const outsider = await fx.user('Synthetic Room Outsider');
    const room = await fx.room(owner, false);
    ok(await fx.admin.from('study_rooms').update({ max_members: 2 }).eq('id', room.id));

    assert.equal(ok(await fx.admit(friend, room)).status, 'admitted');
    assert.equal(ok(await fx.admit(friend, room)).status, 'admitted', 'existing members can rejoin at capacity');
    assert.equal(ok(await fx.admit(outsider, room)).status, 'full');
    const members = ok(await fx.admin.from('room_members').select('user_id').eq('room_id', room.id));
    assert.equal(members.length, 2);

    ok(await owner.client.from('user_followers').insert({
      follower_id: owner.id, following_id: friend.id, status: 'pending',
    }));
    const request = ok(await friend.client.from('notifications').select('id').eq('actor_id', owner.id)
      .eq('action_label', 'accept_decline').single());
    ok(await friend.client.rpc('respond_focusroom_follow', { p_notification: request.id, p_accept: true }));
    const directory = ok(await owner.client.rpc('focusroom_friend_directory', { p_query: '' }));
    assert.equal(directory.find((entry) => entry.user_id === friend.id)?.relation, 'accepted');

    ok(await owner.client.rpc('focusroom_set_presence', { p_online: true, p_room: room.id }));
    const online = ok(await owner.client.rpc('focusroom_friend_directory', { p_query: '' }));
    assert.equal(online.find((entry) => entry.user_id === friend.id)?.is_online, false,
      'the owner cannot see another non-friend presence before a relationship exists');
    ok(await friend.client.rpc('focusroom_set_presence', { p_online: true, p_room: room.id }));
    const friends = ok(await owner.client.rpc('focusroom_friend_directory', { p_query: '' }));
    assert.equal(friends.find((entry) => entry.user_id === friend.id)?.is_online, true);
    const outsiderSearch = ok(await outsider.client.rpc('focusroom_friend_directory', { p_query: 'Synthetic Room Friend' }));
    assert.equal(outsiderSearch.find((entry) => entry.user_id === friend.id)?.is_online, false,
      'non-friends cannot see another profile presence');
    assert.equal(outsiderSearch.find((entry) => entry.user_id === friend.id)?.current_room_id, null);

    const privateRoom = await fx.room(owner, true);
    assert.equal(ok(await friend.client.rpc('admit_focusroom_member', {
      p_actor: friend.id, p_room_id: privateRoom.id, p_code: null,
    })).status, 'denied');
    ok(await owner.client.rpc('focusroom_invite_friend', { p_room: privateRoom.id, p_friend: friend.id }));
    assert.equal(ok(await friend.client.rpc('admit_focusroom_member', {
      p_actor: friend.id, p_room_id: privateRoom.id, p_code: null,
    })).status, 'admitted');
    assert.equal(ok(await friend.client.rpc('admit_focusroom_member', {
      p_actor: friend.id, p_room_id: privateRoom.id, p_code: null,
    })).status, 'admitted', 'the authorized invitee can rejoin idempotently');
    assert.ok((await outsider.client.rpc('admit_focusroom_member', {
      p_actor: outsider.id, p_room_id: privateRoom.id, p_code: null,
    })).data?.status !== 'admitted');

    const removed = await owner.client.from('user_followers').delete()
      .eq('follower_id', owner.id).eq('following_id', friend.id);
    assert.equal(removed.error, null);
    const afterRemoval = ok(await owner.client.rpc('focusroom_friend_directory', { p_query: 'Synthetic Room Friend' }));
    assert.equal(afterRemoval.find((entry) => entry.user_id === friend.id)?.relation, 'none');

    ok(await outsider.client.from('user_followers').insert({
      follower_id: outsider.id, following_id: owner.id, status: 'pending',
    }));
    const rejectedRequest = ok(await owner.client.from('notifications').select('id').eq('actor_id', outsider.id)
      .eq('action_label', 'accept_decline').single());
    ok(await owner.client.rpc('respond_focusroom_follow', { p_notification: rejectedRequest.id, p_accept: false }));
    const rejected = await owner.client.from('user_followers').select('id')
      .eq('follower_id', outsider.id).eq('following_id', owner.id).maybeSingle();
    assert.equal(rejected.data, null);
    assert.equal(rejected.error, null);
  } finally {
    await fx.cleanup();
  }
});
