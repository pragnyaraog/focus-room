import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export function watchInserts(client, table, filter, label) {
  const channel = client.channel(`phase2-${label.replaceAll(' ', '-')}-${randomUUID()}`);
  const ids = new Set();
  let joined = false;
  let postgresReady = false;
  let status = 'joining';
  let failure;
  const ready = new Promise((resolve, reject) => {
    function update() {
      if (failure) reject(new Error(`${label}: ${failure}`));
      if (joined && postgresReady) resolve();
    }
    channel.on('postgres_changes', { schema: 'public', table, event: 'INSERT', filter }, ({ new: row }) => {
      ids.add(row.id);
    }).on('system', {}, ({ extension, status: systemStatus }) => {
      if (extension !== 'postgres_changes') return;
      status = `postgres_changes:${systemStatus}`;
      postgresReady = systemStatus === 'ok';
      if (systemStatus === 'error') failure = 'Postgres Changes subscription rejected';
      update();
    }).subscribe((next) => {
      if (next === 'SUBSCRIBED') joined = true;
      else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(next)) failure = next;
      update();
    });
  });
  return {
    ids,
    async waitUntilReady() {
      let timer;
      try {
        await Promise.race([ready, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(
            `${label}: no Postgres Changes readiness (join=${joined}, status=${status})`,
          )), 6000);
        })]);
      } finally {
        clearTimeout(timer);
      }
    },
    assertHealthy() { assert.equal(failure, undefined, `${label}: subscription became unhealthy`); },
    stop: () => client.removeChannel(channel),
  };
}

export async function requireDelivery(watch, id, label) {
  const deadline = Date.now() + 6000;
  while (!watch.ids.has(id) && Date.now() < deadline) {
    watch.assertHealthy();
    await delay(50);
  }
  assert.ok(watch.ids.has(id), `${label}: no event for committed, REST-verified message ${id}`);
}
