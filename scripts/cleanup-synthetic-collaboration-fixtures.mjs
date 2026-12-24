import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';

assert.equal(process.env.FOCUSROOM_DB_TEST_AUTHORIZATION, 'isolated-local-fixtures-only',
  'Set FOCUSROOM_DB_TEST_AUTHORIZATION=isolated-local-fixtures-only');
const stage = process.env.FOCUSROOM_STAGE_DIR || join(homedir(), 'focusroom-phase2-stage');
const status = parseEnv(execFileSync('supabase', ['status', '--workdir', stage, '-o', 'env'], { encoding: 'utf8' }));
const url = new URL(status.API_URL || status.SUPABASE_URL || status.PROJECT_URL);
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === '54321', 'Refusing non-local Supabase cleanup.');
const admin = createClient(url.origin, status.SERVICE_ROLE_KEY || status.SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } });
const users = [];
for (let page = 1; page <= 20; page += 1) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  users.push(...data.users);
  if (data.users.length < 1000) break;
}
const syntheticIds = new Set(users.filter(({ email }) => /^phase4-[0-9a-f-]{36}@example\.test$/i.test(email || '')).map(({ id }) => id));
if (!syntheticIds.size) {
  console.log('No confirmed Phase 4 synthetic accounts found; nothing to clean.');
  process.exit(0);
}
const { data: rooms, error: roomError } = await admin.from('study_rooms')
  .select('id,name,created_by').in('created_by', [...syntheticIds]).limit(1000);
if (roomError) throw roomError;
const candidates = [];
for (const room of rooms || []) {
  if (!['Phase 4 synthetic room', 'Phase four ', 'Capacity check '].some((marker) => room.name.startsWith(marker))) continue;
  const { data: members, error } = await admin.from('room_members').select('user_id').eq('room_id', room.id);
  if (error) throw error;
  if ((members || []).every(({ user_id }) => syntheticIds.has(user_id))) candidates.push(room);
}
console.log(`Local endpoint: ${url.origin}`);
console.log(`Confirmed synthetic accounts: ${syntheticIds.size}`);
console.log(`Rooms with synthetic owners and only synthetic members: ${candidates.length}`);
for (const room of candidates) console.log(`- ${room.name} (${room.id})`);
if (process.argv.includes('--confirm')) {
  for (const room of candidates) {
    const { error } = await admin.from('study_rooms').delete().eq('id', room.id).eq('created_by', room.created_by);
    if (error) throw error;
  }
  console.log('Confirmed synthetic rooms removed. Synthetic auth accounts were retained.');
} else {
  console.log('Preview only. Re-run with --confirm to remove only the listed synthetic rooms.');
}
