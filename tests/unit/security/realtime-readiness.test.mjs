import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { watchInserts } from '../../integration/database/realtime-delivery.mjs';

test('a channel join alone cannot release a Postgres Changes producer', async () => {
  const handlers = new Map();
  let onJoin;
  const channel = {
    on(event, _filter, callback) {
      handlers.set(event, callback);
      return this;
    },
    subscribe(callback) { onJoin = callback; },
  };
  const watcher = watchInserts({ channel: () => channel }, 'room_messages', 'room_id=eq.fixture', 'member');
  let ready = false;
  const waiting = watcher.waitUntilReady().then(() => { ready = true; });
  onJoin('SUBSCRIBED');
  await setImmediate();
  assert.equal(ready, false);
  handlers.get('system')({ extension: 'postgres_changes', status: 'ok' });
  await waiting;
  assert.equal(ready, true);
});
