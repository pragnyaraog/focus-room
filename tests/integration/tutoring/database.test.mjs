import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

test('tutoring preferences and derived room scope persist behind existing thread policies', async () => {
  const fx = openFixtures();
  try {
    const host = await fx.user('Synthetic tutoring host');
    const learner = await fx.user('Synthetic tutoring learner');
    const outsider = await fx.user('Synthetic tutoring outsider');
    const room = await fx.room(host, true);
    assert.equal(ok(await fx.admit(learner, room, room.code)).status, 'admitted');
    async function thread(roomId) {
      const result = await learner.client.from('doubt_sessions').insert({
        room_id: roomId, user_id: learner.id, title: 'Synthetic tutoring conversation',
      }).select('id').single();
      return ok(result).id;
    }
    const personal = await thread(null);
    const session = await thread(room.id);
    const payload = { sender: 'user', content: 'What is normalization?' };
    assert.ok((await learner.client.from('doubt_messages').insert({
      ...payload, session_id: personal, explanation_preference: 'invalid',
    })).error);
    const preference = await learner.client.from('doubt_messages').insert({
      ...payload, session_id: session, explanation_preference: 'exam', tutoring_room_id: randomUUID(),
    }).select('id,explanation_preference,tutoring_room_id').single();
    const saved = ok(preference);
    assert.equal(saved.explanation_preference, 'exam');
    assert.equal(saved.tutoring_room_id, room.id);
    const defaultRow = ok(await learner.client.from('doubt_messages').insert({
      ...payload, session_id: personal, tutoring_room_id: room.id,
    }).select('explanation_preference,tutoring_room_id').single());
    assert.deepEqual(defaultRow, { explanation_preference: 'auto', tutoring_room_id: null });
    const read = async (actor) => ok(await actor.client.from('doubt_messages')
      .select('id,explanation_preference,tutoring_room_id').eq('id', saved.id));
    assert.deepEqual(await read(learner), [saved]);
    assert.deepEqual(await read(outsider), []);
    ok(await host.client.rpc('manage_focusroom', { p_room_id: room.id, p_action: 'remove', p_member: learner.id }));
    assert.deepEqual(await read(learner), []);
    ok(await fx.admin.from('study_rooms').delete().eq('id', room.id));
    assert.deepEqual(await read(learner), [saved]);
    const afterDelete = ok(await learner.client.from('doubt_sessions').select('room_id').eq('id', session).single());
    assert.equal(afterDelete.room_id, null);
    assert.notEqual(saved.tutoring_room_id, afterDelete.room_id);
  } finally { await fx.cleanup(); }
});
