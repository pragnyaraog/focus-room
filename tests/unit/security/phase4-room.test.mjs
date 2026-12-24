import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createRoomMesh, MEDIA_LIMIT } from '../../../lib/rooms/mesh.js';

test('room mesh bounds the peer count and does not act on an unknown sender', async () => {
  const peers = [];
  const changes = [];
  const signals = [];
  const previousStream = globalThis.MediaStream;
  const previousPeer = globalThis.RTCPeerConnection;
  globalThis.MediaStream = class { addTrack() {} };
  globalThis.RTCPeerConnection = class {
    state = 'stable';
    streams = [];
    constructor() { peers.push(this); }
    get signalingState() { return this.state; }
    getTransceivers() { return this.streams; }
    addTransceiver(kind) {
      const stream = { receiver: { track: { kind } }, sender: { replaceTrack: async (track) => { stream.track = track; } } };
      this.streams.push(stream);
      return stream;
    }
    async setRemoteDescription(description) { this.remoteDescription = description; }
    async setLocalDescription() { this.localDescription = { type: 'answer', sdp: 'test' }; }
    async addIceCandidate(candidate) { this.candidate = candidate; }
    close() { this.closed = true; }
  };
  const mesh = createRoomMesh({
    id: 'z', iceServers: [], signal: async (...args) => signals.push(args), update: (...args) => changes.push(args),
  });
  try {
    mesh.reconcile(['a', 'b', 'c', 'd', 'e']);
    mesh.reconcile(['a', 'b', 'c', 'd', 'e']);
    assert.equal(peers.length, MEDIA_LIMIT - 1);
    await mesh.receive('outside', { kind: 'offer', sdp: 'test' });
    assert.equal(signals.length, 0);
    await mesh.receive('a', { kind: 'ice', candidate: { candidate: 'test' } });
    assert.equal(peers[0].candidate, undefined);
    await mesh.receive('a', { kind: 'offer', sdp: 'test' });
    assert.deepEqual(peers[0].candidate, { candidate: 'test' });
    assert.deepEqual(signals, [['a', { kind: 'answer', sdp: 'test' }]]);
    mesh.reconcile(['b']);
    assert.equal(peers[0].closed, true);
    assert.ok(changes.some(([id, stream]) => id === 'a' && !stream));
  } finally {
    mesh.dispose();
    globalThis.MediaStream = previousStream;
    globalThis.RTCPeerConnection = previousPeer;
  }
  assert.ok(peers.every(({ closed }) => closed));
});

test('room signal path binds both leases to an active room and denies browser-originated Broadcast', async () => {
  const sql = await readFile(new URL('../../../supabase/migrations/20261210000100_room_collaboration.sql', import.meta.url), 'utf8');
  const policies = await readFile(new URL('../../../supabase/migrations/managed/20261210000150_room_collaboration_realtime.sql', import.meta.url), 'utf8');
  const signal = sql.split('create function public.focusroom_room_signal')[1].split('create function ')[0];
  assert.match(signal, /from public\.study_rooms where id = p_room for update/);
  assert.match(signal, /user_id = auth\.uid\(\) and session_id::text = auth\.jwt\(\)->>'session_id'/);
  assert.match(signal, /room_connection_valid\(c\)/);
  assert.match(signal, /realtime\.send\(jsonb_build_object\('from', p_connection/);
  assert.match(sql, /p_extension = 'broadcast' and not p_write/);
  assert.match(policies, /as restrictive for insert to authenticated/);
});
