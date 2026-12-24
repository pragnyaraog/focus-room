import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

if (process.env.FOCUSROOM_DB_TEST_AUTHORIZATION !== 'isolated-local-fixtures-only') {
  throw new Error('Explicit authorization for disposable local fixtures is required.');
}

const endpoint = new URL(process.env.FOCUSROOM_TEST_URL);
const database = new URL(process.env.FOCUSROOM_TEST_DATABASE_URL);
if (!['http://127.0.0.1:54321', 'http://127.0.0.1:55321'].includes(endpoint.origin) ||
    database.protocol !== 'postgresql:' || database.hostname !== '127.0.0.1' ||
    Number(database.port) !== Number(endpoint.port) + 1 || database.pathname !== '/postgres') {
  throw new Error('Expected the disposable Supabase CLI loopback endpoints.');
}
const { FOCUSROOM_TEST_ANON_KEY: anonKey, FOCUSROOM_TEST_SERVICE_ROLE_KEY: serviceKey,
  FOCUSROOM_TEST_FIXTURES: fixtureFile, FOCUSROOM_TEST_JWT_FILE: jwtFile } = process.env;
if (![anonKey, serviceKey, fixtureFile, jwtFile].every(Boolean)) throw new Error('Missing fixture configuration.');
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(endpoint.href, serviceKey, options);

function checked(result) {
  if (result.error) throw new Error('Fixture operation failed: ' + (result.error.code || result.error.name));
  return result.data;
}

const realtimeOnly = process.argv.includes('--realtime-only');
const fixture = {};
const jwtLines = [];
const objects = {};
for (const role of ['owner', 'member', 'stranger']) {
  const email = `focusroom-${role}-${randomUUID()}@example.test`;
  const password = randomUUID() + randomUUID();
  const { user } = checked(await service.auth.admin.createUser({ email, password, email_confirm: true }));
  fixture[role] = user.id;
  const browser = createClient(endpoint.href, anonKey, options);
  const { session } = checked(await browser.auth.signInWithPassword({ email, password }));
  jwtLines.push(`FOCUSROOM_TEST_${role.toUpperCase()}_JWT=${session.access_token}`);
  if (role === 'owner' && !realtimeOnly) {
    const storage = browser.storage.from('documents');
    for (const key of ['visible', 'hidden']) {
      const path = `${user.id}/${key}.txt`;
      checked(await storage.upload(path, new Blob(['Synthetic database fixture content.'], { type: 'text/plain' })));
      const source = checked(await storage.info(path));
      if (!source.id || !source.version) throw new Error('Unexpected Storage source metadata.');
      objects[key] = source;
      if (key === 'visible') fixture.visibleObject = path;
    }
    fixture.ownerObject = `${user.id}/hidden.txt`;
  }
}

if (realtimeOnly) {
  const code = randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase();
  fixture.privateRoom = checked(await service.from('study_rooms').insert({
    name: 'Synthetic Realtime target', created_by: fixture.owner, is_private: true,
    max_members: 3, room_code: code,
  }).select('id').single()).id;
  const membership = checked(await service.rpc('admit_focusroom_member', {
    p_actor: fixture.member, p_room_id: null, p_code: code,
  }));
  if (membership.status !== 'admitted' || membership.room_id !== fixture.privateRoom) {
    throw new Error('Could not seed private-room membership.');
  }
} else {
  for (const key of ['privateRoom', 'capacityRoom', 'inviteRoom', 'roomMessage', 'sharedNote',
    'editorNote', 'match', 'requestMatch', 'matchMessage', 'visibleDocument', 'hiddenDocument', 'studySession',
    'doubtSession', 'quotaActor', 'expiredQuotaActor']) fixture[key] = randomUUID();
  fixture.validCode = randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase();
  fixture.invalidCode = randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase();
  fixture.syntheticQueryVector = Array.from({ length: 768 }, (_, i) => i === 0 ? 1 : 0);

  const value = (input) => "'" + String(input).replaceAll("'", "''") + "'";
  const f = Object.fromEntries(Object.entries(fixture).map(([k, v]) => [k, value(v)]));
  const sql = `
  begin;
  insert into public.study_rooms (id,name,created_by,is_private,max_members,room_code) values
    (${f.privateRoom},'Synthetic private room',${f.owner},true,4,null),
    (${f.capacityRoom},'Synthetic capacity room',${f.owner},false,2,null),
    (${f.inviteRoom},'Synthetic invite room',${f.owner},true,4,${f.validCode});
  insert into public.room_members (room_id,user_id) values (${f.privateRoom},${f.member});
  insert into public.room_messages (id,room_id,sender_id,content) values
    (${f.roomMessage},${f.privateRoom},${f.owner},'Synthetic chat message');
  insert into public.notes (id,owner_id,title,content) values
    (${f.sharedNote},${f.owner},'Synthetic viewer note','Fixture text'),
    (${f.editorNote},${f.owner},'Synthetic editor note','Fixture text');
  insert into public.note_shares (note_id,shared_by,shared_with,permission) values
    (${f.sharedNote},${f.owner},${f.member},'viewer'),
    (${f.editorNote},${f.owner},${f.member},'editor');
  insert into public.ai_matches (id,user_a_id,user_b_id,status) values
    (${f.match},${f.owner},${f.member},'accepted'),
    (${f.requestMatch},${f.owner},${f.stranger},'pending');
  insert into public.match_messages (id,match_id,sender_id,content) values
    (${f.matchMessage},${f.match},${f.owner},'Synthetic participant message');
  insert into public.documents (id,owner_id,room_id,title,file_url,ingestion_status,
    embedding_model,source_mime_type,source_object_id,source_object_version,indexed_at) values
    (${f.visibleDocument},${f.owner},${f.privateRoom},'Visible fixture',${value(fixture.owner + '/visible.txt')},
      'ready','gemini-embedding-2','text/plain',${value(objects.visible.id)},${value(objects.visible.version)},now()),
    (${f.hiddenDocument},${f.owner},null,'Hidden fixture',${f.ownerObject},
      'ready','gemini-embedding-2','text/plain',${value(objects.hidden.id)},${value(objects.hidden.version)},now());
  insert into public.document_chunks (document_id,content,embedding,chunk_index) values
    (${f.visibleDocument},'Visible chunk',${value(JSON.stringify(fixture.syntheticQueryVector))},0),
    (${f.hiddenDocument},'Hidden chunk',${value(JSON.stringify(fixture.syntheticQueryVector))},0);
  insert into public.study_sessions (id,user_id) values (${f.studySession},${f.owner});
  insert into public.doubt_sessions (id,user_id) values (${f.doubtSession},${f.owner});
  insert into focusroom_security.quota_actor_window values
    (${f.quotaActor},'room_code',date_trunc('minute',now()) - interval '1 minute',(now() at time zone 'UTC')::date,1,28),
    (${f.expiredQuotaActor},'room_code',date_trunc('minute',now()) - interval '2 days',(now() at time zone 'UTC')::date - 2,5,30);
  commit;
  `;
  execFileSync('psql', ['-X', '-v', 'ON_ERROR_STOP=1', '-q'], {
    input: sql,
    env: {
      ...process.env, PGHOST: database.hostname, PGHOSTADDR: database.hostname, PGPORT: database.port, PGDATABASE: 'postgres',
      PGUSER: decodeURIComponent(database.username), PGPASSWORD: decodeURIComponent(database.password),
      PGSSLMODE: 'disable',
    },
    stdio: ['pipe', 'inherit', 'inherit'],
  });
}
await writeFile(fixtureFile, JSON.stringify(fixture, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
await writeFile(jwtFile, jwtLines.join('\n') + '\n', { mode: 0o600, flag: 'wx' });
