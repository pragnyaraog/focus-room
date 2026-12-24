import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

test('parser admission binds the current actor, lease and storage object', { timeout: 60000 }, async () => {
  const fx = openFixtures();
  try {
    const owner = await fx.user('Parser owner');
    const other = await fx.user('Parser outsider');
    const bucket = owner.client.storage.from('documents');
    const key = owner.id + '/' + randomUUID() + '.txt';
    ok(await bucket.upload(key, Buffer.from('Synthetic text'), { contentType: 'text/plain' }));
    try {
      const info = ok(await bucket.info(key));
      const { token } = ok(await fx.admin.rpc('claim_focusroom_ingestion', {
        p_actor: owner.id, p_room: null, p_title: 'Synthetic.txt', p_key: key,
        p_object: info.id, p_version: info.version, p_mime: 'text/plain',
      }));
      const check = async (user, admit, current = token) => ok(await user.client.rpc('focusroom_check_ingestion',
        { p_object: info.id, p_token: current, p_admit: admit }));
      assert.equal(await check(other, true), false);
      assert.equal(await check(owner, true, randomUUID()), false);
      assert.equal(await check(owner, true), true);
      assert.equal(await check(owner, false), true);
      ok(await fx.admin.rpc('fail_focusroom_ingestion', { p_actor: owner.id, p_object: info.id, p_token: token }));
      assert.equal(await check(owner, false), false);
    } finally { ok(await bucket.remove([key])); }
  } finally { await fx.cleanup(); }
});
