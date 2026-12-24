import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';

const api = 'http://127.0.0.1:54321';

export function openFixtures() {
  assert.equal(process.env.FOCUSROOM_DB_TEST_AUTHORIZATION, 'isolated-local-fixtures-only');
  const stage = process.env.FOCUSROOM_STAGE_DIR || join(homedir(), 'focusroom-phase2-stage');
  let config;
  try {
    config = parseEnv(execFileSync('supabase', ['status', '--workdir', stage, '-o', 'env'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }));
  } catch {
    throw new Error('The local Supabase stack could not be verified.');
  }
  const url = new URL(config.API_URL || config.SUPABASE_URL || config.PROJECT_URL);
  assert.ok([api + '/', 'http://localhost:54321/'].includes(url.href), 'Expected a loopback Supabase endpoint');
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(api, config.SERVICE_ROLE_KEY || config.SECRET_KEY, options);
  const users = [];
  const rooms = [];

  return {
    admin,
    rooms,
    async user(name) {
      const email = 'phase4-' + randomUUID() + '@example.test';
      const password = 'Test only ' + randomUUID();
      const user = ok(await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: name },
      })).user;
      users.push(user.id);
      const client = createClient(api, config.PUBLISHABLE_KEY || config.ANON_KEY, options);
      ok(await client.auth.signInWithPassword({ email, password }));
      return { id: user.id, email, password, client };
    },
    async room(owner, restricted = false) {
      const code = randomUUID().slice(0, 8).toUpperCase();
      const { id } = ok(await admin.from('study_rooms').insert({
        created_by: owner.id, name: 'Phase 4 synthetic room', is_private: restricted,
        room_code: code, max_members: 8, status: 'active', subject: 'Mathematics',
      }).select('id').single());
      rooms.push(id);
      return { id, code };
    },
    async admit(user, room, code = null) {
      return admin.rpc('admit_focusroom_member', { p_room_id: code ? null : room.id, p_actor: user.id, p_code: code });
    },
    async cleanup() {
      const failures = [];
      const roomIds = new Set(rooms);
      const attempt = async (label, operation) => {
        try {
          ok(await operation());
          return true;
        } catch (error) {
          failures.push(`${label}: ${error?.message || 'fixture cleanup failed'}`);
          return false;
        }
      };

      // Remove only rooms and accounts created by this fixture instance. Run
      // every cleanup even if one request fails so a transient error does not
      // strand the remainder of the synthetic data.
      if (users.length) {
        try {
          const { data, error } = await admin.from('study_rooms').select('id').in('created_by', users);
          if (error) throw error;
          for (const room of data || []) roomIds.add(room.id);
        } catch (error) {
          failures.push(`owned room discovery: ${error?.message || 'fixture cleanup failed'}`);
        }
      }
      const ownedRoomIds = [...roomIds];
      if (ownedRoomIds.length) {
        // room_messages intentionally has no room_id FK in the baseline, so
        // remove messages for these known fixture room IDs explicitly.
        const messagesCleared = await attempt('room messages', () => admin.from('room_messages').delete().in('room_id', ownedRoomIds));
        const membershipsCleared = await attempt('room memberships', () => admin.from('room_members').delete().in('room_id', ownedRoomIds));
        if (messagesCleared && membershipsCleared) {
          for (const roomId of ownedRoomIds) {
            await attempt(`room ${roomId}`, () => admin.from('study_rooms').delete().eq('id', roomId));
          }
        }
      }
      if (!failures.length) {
        for (const id of users) {
          await attempt(`fixture user ${id}`, () => admin.auth.admin.deleteUser(id));
        }
      }
      if (failures.length) throw new Error(`Synthetic fixture cleanup incomplete: ${failures.join('; ')}`);
    },
  };
}

export function ok({ data, error }) {
  assert.equal(error?.code || (error ? 'provider_error' : null), null);
  return data;
}
