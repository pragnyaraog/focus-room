import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const migrations = new URL('../../../supabase/migrations/', import.meta.url);

test('the document-source index is created once, after its column, in application migration 00500', () => {
  const definition = /create\s+unique\s+index\s+focusroom_documents_source_object\b/i;
  const matches = readdirSync(migrations, { recursive: true })
    .filter((path) => path.endsWith('.sql'))
    .map((path) => [path, readFileSync(new URL(path, migrations), 'utf8')])
    .flatMap(([path, sql]) => Array.from(sql.matchAll(new RegExp(definition.source, 'gi')),
      (match) => ({ path, sql, offset: match.index })));

  assert.deepEqual(matches.map(({ path }) => path), ['20261208000500_document_authorization.sql']);
  const [{ sql, offset }] = matches;
  assert.match(sql.slice(0, offset), /add\s+column\s+source_object_id\s+uuid\b/i);
  const storage = readFileSync(new URL('managed/20261208000150_storage_policies.sql', migrations), 'utf8');
  assert.doesNotMatch(storage, /\bsource_object_id\b|\bcreate\s+(?:unique\s+)?index\b/i);
});

test('fresh baseline defines each application routine before any other routine calls it', () => {
  const baseline = readFileSync(new URL('fresh/20261208000000_catalog_baseline.sql', migrations), 'utf8');
  // The catalog baseline uses one `$function$`-quoted body per public routine.
  const routines = Array.from(baseline.matchAll(
    /^create(?: or replace)? function public\.(\w+)\([^]*?\bas\s+\$function\$([^]*?)\$function\$;/gim,
  ), ([_, name, body]) => ({ name, body }));
  const names = routines.map(({ name }) => name);
  assert.equal(routines.length, (baseline.match(/^create(?: or replace)? function public\./gim) || []).length);
  assert.equal(new Set(names).size, names.length, 'Baseline routine names must be unique');

  const caller = routines.find(({ name }) => name === 'get_accessible_document_ids');
  assert.match(caller?.body ?? '', /\bis_room_member\s*\(\s*target_room_id\b/i);
  assert.match(baseline, /revoke all on function public\.is_room_member\(uuid\) from public, anon, authenticated;\s*create or replace function public\.get_accessible_document_ids/i);

  const defined = new Set();
  for (const { name, body } of routines) {
    defined.add(name);
    for (const dependency of names) {
      if (new RegExp(`\\b${dependency}\\s*\\(`, 'i').test(body)) {
        assert.ok(defined.has(dependency), `${name} calls ${dependency} before its definition`);
      }
    }
  }
});
