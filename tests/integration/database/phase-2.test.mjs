// Phase 2 integration contract. Run explicitly against a freshly seeded, isolated local Supabase stack.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { watchInserts, requireDelivery } from './realtime-delivery.mjs';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createClient } from '@supabase/supabase-js';

if (process.env.FOCUSROOM_DB_TEST_AUTHORIZATION !== 'isolated-local-fixtures-only') {
  throw new Error('Explicit authorization for disposable local fixtures is required.');
}
const endpoint = new URL(process.env.FOCUSROOM_TEST_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname) ||
    !['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) {
  throw new Error('Use a credential-free loopback Supabase endpoint.');
}
const required = (key) => {
  const value = process.env[key];
  if (!value) throw new Error(`Missing fixture configuration: ${key}`);
  return value;
};
const fixtures = JSON.parse(await readFile(required('FOCUSROOM_TEST_FIXTURES'), 'utf8'));
const publishableKey = required('FOCUSROOM_TEST_ANON_KEY');
const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
const anon = createClient(endpoint.href, publishableKey, { auth });
const service = createClient(endpoint.href, required('FOCUSROOM_TEST_SERVICE_ROLE_KEY'), { auth });
const roleClient = async (role) => {
  const token = required(`FOCUSROOM_TEST_${role.toUpperCase()}_JWT`);
  const client = createClient(endpoint.href, publishableKey, { auth, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await client.auth.getUser(token);
  assert.ok(!error && data.user?.id === fixtures[role], `Invalid synthetic ${role} identity`);
  await client.realtime.setAuth(token);
  return client;
};
const owner = await roleClient('owner');
const member = await roleClient('member');
const stranger = await roleClient('stranger');
assert.equal(new Set([fixtures.owner, fixtures.member, fixtures.stranger]).size, 3);
after(() => {
  for (const client of [member, stranger, owner]) client.realtime.disconnect();
});

function succeeded(result) {
  // Do not emit responses or credentials on failure.
  assert.equal(result.error?.code ?? (result.error ? 'error' : null), null);
  return result.data;
}
function denied(result) {
  if (result.error) {
    assert.ok(['42501', 'PGRST301', 'PGRST302', 'PGRST116', '403', '401'].includes(String(result.error.code || result.error.statusCode || result.error.status)), 'Expected permission denial');
  } else assert.deepEqual(result.data, []);
}
const byId = (client, table, id) => client.from(table).select('id').eq('id', id);
const admission = (actor, room, code = null, client = service) => client.rpc('admit_focusroom_member', {
  p_actor: actor, p_room_id: room, p_code: code,
});
const reserve = (actor, operation, units, client = service) => client.rpc('reserve_focusroom_quota', {
  p_actor: actor, p_operation: operation, p_units: units,
});

test('private room, roster and chat isolate anonymous and unrelated actors', async () => {
  assert.equal(succeeded(await byId(member, 'study_rooms', fixtures.privateRoom)).length, 1);
  assert.equal(succeeded(await byId(member, 'room_messages', fixtures.roomMessage)).length, 1);
  for (const client of [anon, stranger]) {
    denied(await byId(client, 'study_rooms', fixtures.privateRoom));
    denied(await byId(client, 'room_messages', fixtures.roomMessage));
    denied(await client.from('room_members').select('user_id').eq('room_id', fixtures.privateRoom));
  }
  assert.equal(succeeded(await admission(fixtures.stranger, fixtures.privateRoom)).status, 'denied');
  assert.equal(succeeded(await admission(fixtures.stranger, null, fixtures.invalidCode)).status, 'denied');
  assert.equal(succeeded(await admission(fixtures.member, fixtures.privateRoom)).status, 'admitted');
});

test('direct membership writes and escalating a member role are denied', async () => {
  denied(await stranger.from('room_members').insert({
    room_id: fixtures.privateRoom, user_id: fixtures.stranger, role: 'host',
  }).select('user_id'));
  denied(await member.from('room_members').update({ role: 'host' })
    .eq('room_id', fixtures.privateRoom).eq('user_id', fixtures.member).select('role'));
  assert.equal(succeeded(await owner.from('room_members').select('role')
    .eq('room_id', fixtures.privateRoom).eq('user_id', fixtures.member).single()).role, 'member');
  assert.ok((await admission(fixtures.stranger, fixtures.privateRoom, null, stranger)).error);
  assert.ok((await stranger.from('study_rooms').select('room_code').eq('id', fixtures.capacityRoom)).error);
});

test('two concurrent joins for the last public seat admit exactly one', async () => {
  const outcomes = await Promise.all([fixtures.member, fixtures.stranger]
    .map(async (actor) => succeeded(await admission(actor, fixtures.capacityRoom)).status));
  assert.deepEqual(outcomes.sort(), ['admitted', 'full']);
  const result = await owner.from('room_members').select('user_id', { count: 'exact', head: true })
    .eq('room_id', fixtures.capacityRoom);
  succeeded(result);
  assert.equal(result.count, 2);
  const roster = succeeded(await owner.from('room_members').select('user_id').eq('room_id', fixtures.capacityRoom));
  const winner = roster.find((row) => row.user_id !== fixtures.owner).user_id;
  const leaving = winner === fixtures.member ? member : stranger;
  const standby = winner === fixtures.member ? fixtures.stranger : fixtures.member;
  const [left, alternate] = await Promise.all([
    leaving.rpc('leave_focusroom', { p_room_id: fixtures.capacityRoom }),
    admission(standby, fixtures.capacityRoom),
  ]);
  assert.equal(succeeded(left), 'left');
  assert.ok(['full', 'admitted'].includes(succeeded(alternate).status));
  assert.equal(succeeded(await admission(standby, fixtures.capacityRoom)).status, 'admitted');
  assert.equal(succeeded(await owner.rpc('leave_focusroom', { p_room_id: fixtures.capacityRoom })), 'last_host');
  assert.ok((await leaving.rpc('manage_focusroom', { p_room_id: fixtures.capacityRoom, p_action: 'close' })).error);
});

test('user-scoped vector RPC intersects caller IDs with authorized documents', async () => {
  const candidates = [fixtures.visibleDocument, fixtures.hiddenDocument];
  const args = { query_embedding: fixtures.syntheticQueryVector, match_document_ids: candidates, match_count: 6 };
  denied(await byId(member, 'documents', fixtures.hiddenDocument));
  const matches = succeeded(await member.rpc('match_document_chunks', args));
  assert.ok(matches.some((row) => row.document_id === fixtures.visibleDocument), 'Expected positive retrieval control');
  assert.ok(matches.every((row) => row.document_id === fixtures.visibleDocument));
  denied(await anon.rpc('match_document_chunks', args));
});

test('ready provenance rejects nulls and Storage deletion invalidates direct and vector reads', async () => {
  for (const column of ['embedding_model', 'source_mime_type', 'source_object_id', 'source_object_version', 'indexed_at']) {
    const result = await service.from('documents').update({ [column]: null }).eq('id', fixtures.visibleDocument);
    assert.equal(result.error?.code, '23514');
  }
  const removed = await owner.from('documents').delete().eq('id', fixtures.visibleDocument);
  assert.equal(removed.error?.code, '42501');
  succeeded(await owner.storage.from('documents').remove([fixtures.visibleObject]));
  denied(await byId(member, 'documents', fixtures.visibleDocument));
  assert.equal(succeeded(await byId(owner, 'documents', fixtures.visibleDocument)).length, 1);
  const args = { query_embedding: fixtures.syntheticQueryVector, match_document_ids: [fixtures.visibleDocument] };
  for (const client of [owner, member]) {
    assert.deepEqual(succeeded(await client.rpc('match_document_chunks', args)), []);
    denied(await client.from('document_chunks').select('id').eq('document_id', fixtures.visibleDocument));
  }
  assert.equal(succeeded(await service.from('document_chunks').select('id')
    .eq('document_id', fixtures.visibleDocument)).length, 1);
});

test('shared-note viewer reads but cannot edit, and unrelated actor has no access', async () => {
  assert.equal(succeeded(await byId(member, 'notes', fixtures.sharedNote)).length, 1);
  denied(await byId(stranger, 'notes', fixtures.sharedNote));
  denied(await member.from('notes').update({ title: 'Forbidden fixture edit' })
    .eq('id', fixtures.sharedNote).select('id'));
  assert.equal(succeeded(await owner.from('notes').update({ title: 'Allowed fixture edit' })
    .eq('id', fixtures.sharedNote).select('id')).length, 1);
});

test('Match message visibility is limited to the two participants', async () => {
  assert.equal(succeeded(await byId(owner, 'match_messages', fixtures.matchMessage)).length, 1);
  assert.equal(succeeded(await byId(member, 'match_messages', fixtures.matchMessage)).length, 1);
  denied(await byId(stranger, 'match_messages', fixtures.matchMessage));
  denied(await byId(anon, 'match_messages', fixtures.matchMessage));
});

test('atomic quota enforces concurrent limits and resets stale windows', async () => {
  assert.ok((await reserve(fixtures.member, 'room_code', 1, member)).error);
  // Seed quotaActor with 28 room_code units in the current UTC day and no minute usage.
  const reservations = await Promise.all(Array.from({ length: 10 },
    async () => succeeded(await reserve(fixtures.quotaActor, 'room_code', 1))));
  assert.equal(reservations.filter(Boolean).length, 2);
  // Seed expiredQuotaActor at both limits with minute_start and day_start in the past.
  assert.equal(succeeded(await reserve(fixtures.expiredQuotaActor, 'room_code', 1)), true);
});

test('private Storage reads follow object ownership and permission', async () => {
  assert.ok(succeeded(await owner.storage.from('documents').download(fixtures.ownerObject)));
  for (const client of [anon, stranger]) {
    assert.ok((await client.storage.from('documents').download(fixtures.ownerObject)).error);
  }
});

test('Realtime sends synthetic chat to a member and withholds it from a nonmember', { timeout: 20000 }, async () => {
  const membership = (client, room) => client.rpc('is_room_member', { target_room_id: room });
  assert.equal(succeeded(await membership(member, fixtures.privateRoom)), true);
  assert.equal(succeeded(await membership(stranger, fixtures.privateRoom)), false);
  const controlRoom = succeeded(await service.from('study_rooms').insert({
    name: 'Synthetic Realtime subscriber control', created_by: fixtures.stranger, is_private: true,
  }).select('id').single()).id;
  assert.equal(succeeded(await membership(stranger, controlRoom)), true);

  const roomFilter = (room) => `room_id=eq.${room}`;
  const authorized = watchInserts(member, 'room_messages', roomFilter(fixtures.privateRoom), 'room member');
  const unauthorized = watchInserts(stranger, 'room_messages', roomFilter(fixtures.privateRoom), 'room nonmember');
  const control = watchInserts(stranger, 'room_messages', roomFilter(controlRoom), 'nonmember positive control');
  const watches = [authorized, unauthorized, control];
  const insert = async (client, room, sender) => succeeded(await client.from('room_messages').insert({
    room_id: room, sender_id: sender, type: 'text', content: 'Synthetic Realtime delivery check.',
  }).select('id').single()).id;

  try {
    await Promise.all(watches.map((watch) => watch.waitUntilReady()));
    const id = await insert(owner, fixtures.privateRoom, fixtures.owner);
    const negativeWindow = delay(6000);
    assert.deepEqual(succeeded(await byId(member, 'room_messages', id)), [{ id }], 'Member REST visibility for the exact inserted row');
    denied(await byId(stranger, 'room_messages', id));

    const controlId = await insert(stranger, controlRoom, fixtures.stranger);
    assert.deepEqual(succeeded(await byId(stranger, 'room_messages', controlId)), [{ id: controlId }]);
    const outcomes = await Promise.allSettled([
      requireDelivery(authorized, id, 'Room member'),
      (async () => {
        await requireDelivery(control, controlId, 'Nonmember positive control');
        await negativeWindow;
        unauthorized.assertHealthy();
        assert.ok(!unauthorized.ids.has(id), `Nonmember received private chat message ${id}`);
      })(),
    ]);
    const errors = outcomes.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
    if (outcomes[1].status === 'fulfilled' && unauthorized.ids.has(id)) {
      errors.push(new Error(`Nonmember received private chat message ${id}`));
    }
    if (errors.length) throw new AggregateError(errors, errors.map(({ message }) => message).join('; '));
  } finally {
    await Promise.all(watches.map((watch) => watch.stop()));
  }
});

test('sessions and activity RPCs cannot be modified as another user', async () => {
  assert.equal(succeeded(await byId(owner, 'study_sessions', fixtures.studySession)).length, 1);
  denied(await byId(stranger, 'study_sessions', fixtures.studySession));
  denied(await stranger.from('study_sessions').update({ duration_seconds: 0 })
    .eq('id', fixtures.studySession).select('id'));
  assert.ok((await stranger.rpc('record_daily_activity', { target_user_id: fixtures.owner })).error);
  assert.ok((await stranger.rpc('check_and_unlock_achievements', { target_user_id: fixtures.owner })).error);
});

test('a valid private credential admits as member without exposing the code afterward', async () => {
  denied(await byId(stranger, 'study_rooms', fixtures.inviteRoom));
  assert.equal(succeeded(await admission(fixtures.stranger, null, fixtures.validCode)).status, 'admitted');
  assert.equal(succeeded(await byId(stranger, 'study_rooms', fixtures.inviteRoom)).length, 1);
  assert.equal(succeeded(await owner.from('room_members').select('role')
    .eq('room_id', fixtures.inviteRoom).eq('user_id', fixtures.stranger).single()).role, 'member');
  assert.ok((await stranger.from('study_rooms').select('room_code').eq('id', fixtures.inviteRoom)).error);
  assert.equal(succeeded(await owner.rpc('get_focusroom_invite_code', { p_room_id: fixtures.inviteRoom })), fixtures.validCode);
  assert.equal(succeeded(await stranger.rpc('get_focusroom_invite_code', { p_room_id: fixtures.inviteRoom })), null);
});

test('a note editor can change content but cannot take ownership or change grants', async () => {
  assert.equal(succeeded(await byId(member, 'notes', fixtures.editorNote)).length, 1);
  assert.equal(succeeded(await member.rpc('edit_shared_focusroom_note', {
    p_note: fixtures.editorNote, p_title: 'Edited fixture', p_content: 'Synthetic editor fixture.',
  })), fixtures.editorNote);
  assert.ok((await member.from('notes').update({ owner_id: fixtures.member })
    .eq('id', fixtures.editorNote)).error);
  denied(await member.from('note_shares').insert({
    note_id: fixtures.editorNote, shared_by: fixtures.member, shared_with: fixtures.stranger, permission: 'editor',
  }).select('id'));
  denied(await byId(stranger, 'notes', fixtures.editorNote));
});


test('chat denies anonymous, cross-room, spoofed and synthetic AI writes', async () => {
  const msg = { room_id: fixtures.privateRoom, sender_id: fixtures.member, type: 'text', content: 'Synthetic chat' };
  assert.ok((await anon.from('room_messages').insert(msg)).error);
  assert.ok((await stranger.from('room_messages').insert({ ...msg, sender_id: fixtures.stranger })).error);
  assert.ok((await member.from('room_messages').insert({ ...msg, sender_id: fixtures.owner })).error);
  for (const type of ['system', 'ai']) assert.ok((await member.from('room_messages').insert({ ...msg, type })).error);
  assert.ok(succeeded(await member.from('room_messages').insert(msg).select('id').single()).id);
  assert.ok(succeeded(await byId(member, 'room_messages_with_sender', fixtures.roomMessage)).length);
  denied(await byId(stranger, 'room_messages_with_sender', fixtures.roomMessage));
});

test('participant message sends persist, receipts are recipient-only, and status cannot be directly edited', async () => {
  const args = { p_match: fixtures.match, p_content: 'Synthetic canonical message' };
  assert.ok((await stranger.rpc('send_focusroom_match_message', args)).error);
  const message = succeeded(await owner.rpc('send_focusroom_match_message', args));
  assert.equal(message.sender_id, fixtures.owner);
  assert.ok((await member.from('match_messages').update({ is_read: true }).eq('id', message.id)).error);
  assert.ok((await member.from('ai_matches').update({ status: 'rejected' }).eq('id', fixtures.match)).error);
  succeeded(await owner.rpc('read_focusroom_match', { p_match: fixtures.match }));
  assert.equal(succeeded(await owner.from('match_messages').select('is_read').eq('id', message.id).single()).is_read, false);
  succeeded(await member.rpc('read_focusroom_match', { p_match: fixtures.match }));
  assert.equal(succeeded(await owner.from('match_messages').select('is_read').eq('id', message.id).single()).is_read, true);
});

test('global paid budget serializes across distinct actors and operations', async () => {
  const reservations = await Promise.all([
    reserve(fixtures.owner, 'room_ai', 2), reserve(fixtures.member, 'doubt_solver', 2),
  ]);
  const admitted = reservations.map(succeeded);
  assert.equal(admitted.filter(Boolean).length, 1);
  const [actor, operation] = admitted[0] ? [fixtures.member, 'doubt_solver'] : [fixtures.owner, 'room_ai'];
  assert.equal(succeeded(await reserve(actor, operation, 1)), true);
  assert.equal(succeeded(await reserve(actor, operation, 1)), false);
});

test('storage rejects cross-namespace uploads and accepts own namespace', async () => {
  const blob = new Blob(['Synthetic storage namespace test'], { type: 'text/plain' });
  assert.ok((await member.storage.from('documents').upload(`${fixtures.owner}/cross.txt`, blob)).error);
  succeeded(await member.storage.from('documents').upload(`${fixtures.member}/own.txt`, blob));
  const image = new Blob([new Uint8Array([137,80,78,71,13,10,26,10])], { type: 'image/png' });
  assert.ok((await member.storage.from('avatars').upload(`${fixtures.owner}/cross.png`, image)).error);
});

test('privileged RPCs and AI identity are protected and owner session closure is idempotent', async () => {
  assert.ok((await stranger.rpc('compute_compatibility_score', { user_a: fixtures.owner, user_b: fixtures.member })).error);
  assert.ok((await member.rpc('create_notification_if_enabled', {
    target_user_id: fixtures.owner, notif_type: 'new_message', notif_title: 'Forged', notif_body: 'Forged',
  })).error);
  assert.ok((await owner.from('doubt_messages').insert({
    session_id: fixtures.doubtSession, sender: 'ai', content: 'Forged AI response',
  })).error);
  succeeded(await owner.from('doubt_messages').insert({
    session_id: fixtures.doubtSession, sender: 'user', content: 'Synthetic question',
  }));
  assert.ok((await stranger.rpc('finish_focusroom_session', { p_session: fixtures.studySession })).error);
  const finishes = await Promise.all([owner, owner].map((client) =>
    client.rpc('finish_focusroom_session', { p_session: fixtures.studySession })));
  const [first, second] = finishes.map(succeeded);
  assert.ok(first.ended_at);
  assert.equal(first.ended_at, second.ended_at);
  assert.equal(first.duration_seconds, second.duration_seconds);
});

test('note ownership is required to issue shares and links', async () => {
  assert.ok((await member.from('note_public_links').insert({
    note_id: fixtures.sharedNote, created_by: fixtures.member, token: 'synthetic-forged-token',
  })).error);
  const link = succeeded(await owner.from('note_public_links').insert({
    note_id: fixtures.sharedNote, created_by: fixtures.owner, token: randomUUID(),
  }).select('id').single());
  denied(await byId(member, 'note_public_links', link.id));
});


test('only the invitation recipient can accept a match after a persisted invite', async () => {
  const p_match = fixtures.requestMatch;
  assert.ok((await stranger.rpc('respond_focusroom_match', { p_match, p_accept: true })).error);
  assert.ok((await owner.rpc('send_focusroom_match_message', { p_match, p_content: 'Premature chat' })).error);
  succeeded(await owner.rpc('send_focusroom_match_message', { p_match, p_content: 'Synthetic invitation', p_invite: true }));
  for (const client of [owner, member]) {
    assert.ok((await client.rpc('respond_focusroom_match', { p_match, p_accept: true })).error);
  }
  succeeded(await stranger.rpc('respond_focusroom_match', { p_match, p_accept: true }));
  succeeded(await stranger.rpc('send_focusroom_match_message', { p_match, p_content: 'Accepted synthetic chat' }));
});

test('follow requests can only be accepted by the named recipient', async () => {
  const follow = { follower_id: fixtures.member, following_id: fixtures.owner };
  assert.ok((await member.from('user_followers').insert({ ...follow, status: 'accepted' })).error);
  succeeded(await member.from('user_followers').insert({ ...follow, status: 'pending' }));
  const notice = succeeded(await owner.from('notifications').select('id')
    .eq('actor_id', fixtures.member).eq('action_label', 'accept_decline').single());
  assert.ok((await member.rpc('respond_focusroom_follow', { p_notification: notice.id, p_accept: true })).error);
  succeeded(await owner.rpc('respond_focusroom_follow', { p_notification: notice.id, p_accept: true }));
  assert.equal(succeeded(await member.from('user_followers').select('status')
    .eq('follower_id', fixtures.member).eq('following_id', fixtures.owner).single()).status, 'accepted');
});

test('room management enforces owner and moderator boundaries', async () => {
  const p_room_id = fixtures.privateRoom;
  assert.ok((await member.rpc('manage_focusroom', { p_room_id, p_action: 'capacity', p_capacity: 6 })).error);
  succeeded(await owner.rpc('manage_focusroom', { p_room_id, p_action: 'capacity', p_capacity: 6 }));
  succeeded(await owner.rpc('manage_focusroom', {
    p_room_id, p_action: 'role', p_member: fixtures.member, p_role: 'moderator',
  }));
  assert.ok((await member.rpc('manage_focusroom', {
    p_room_id, p_action: 'remove', p_member: fixtures.owner,
  })).error);
  succeeded(await owner.rpc('manage_focusroom', { p_room_id, p_action: 'close' }));
  denied(await byId(member, 'room_messages', fixtures.roomMessage));
  assert.equal(succeeded(await admission(fixtures.member, p_room_id)).status, 'denied');
});

test('Realtime publishes match messages to participants and isolates another account', { timeout: 20000 }, async () => {
  const filter = `match_id=eq.${fixtures.match}`;
  const authorized = watchInserts(member, 'match_messages', filter, 'match participant');
  const unauthorized = watchInserts(stranger, 'match_messages', filter, 'match nonparticipant');
  try {
    await Promise.all([authorized.waitUntilReady(), unauthorized.waitUntilReady()]);
    const { id } = succeeded(await owner.rpc('send_focusroom_match_message', {
      p_match: fixtures.match, p_content: 'Synthetic Realtime message',
    }));
    const negativeWindow = delay(6000);
    assert.deepEqual(succeeded(await byId(member, 'match_messages', id)), [{ id }]);
    denied(await byId(stranger, 'match_messages', id));
    const [delivery, isolation] = await Promise.allSettled([
      requireDelivery(authorized, id, 'Match participant'),
      negativeWindow.then(() => {
        unauthorized.assertHealthy();
        assert.ok(!unauthorized.ids.has(id), `Nonparticipant received match message ${id}`);
      }),
    ]);
    const failures = [delivery, isolation].filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
    if (failures.length) throw new AggregateError(failures, failures.map(({ message }) => message).join('; '));
  } finally {
    await Promise.all([authorized.stop(), unauthorized.stop()]);
  }
});
