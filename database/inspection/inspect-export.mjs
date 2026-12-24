// Offline inventory. Detailed SQL metadata requires the --application-catalog flag.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const directory = new URL('./', import.meta.url);
const root = new URL('../../', import.meta.url);

function decode(value, field) {
  if (typeof value === 'string') return decode(JSON.parse(value), field);
  if (Array.isArray(value) && value.length === 1 && Object.hasOwn(value[0] || {}, field)) {
    return decode(value[0][field], field);
  }
  if (value && typeof value === 'object' && Object.hasOwn(value, field)) return decode(value[field], field);
  return value;
}

async function load(filename, field) {
  try {
    return decode(JSON.parse(await readFile(new URL(filename, directory), 'utf8')), field);
  } catch (error) {
    // A parser error may contain excerpts of sensitive SQL. Suppress the raw message.
    throw new Error(`${filename}: ${error.code === 'ENOENT' ? 'missing' : 'invalid or unreadable JSON'}`);
  }
}

async function collectReferences(path) {
  for (const entry of await readdir(new URL(path + '/', root), { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) {
      await collectReferences(file);
    } else if (/\.[jt]sx?$/.test(file)) {
      const source = await readFile(new URL(file, root), 'utf8');
      for (const call of source.matchAll(/\.\s*(from|rpc)\s*\(\s*(['"])([a-z_][a-z0-9_]*)\2/g)) {
        const [matched, method, , name] = call;
        const before = source.slice(Math.max(0, call.index - 100), call.index);
        const kind = method === 'rpc' ? 'rpc' : /\.storage\s*$/.test(before) ? 'bucket' : 'relation';
        const line = source.slice(0, call.index + matched.length).split('\n').length;
        const key = `${kind}:${name}`;
        if (!references.has(key)) references.set(key, []);
        references.get(key).push(`${file}:${line}`);
      }
    }
  }
}

const sections = ['application_schema_scope', 'relations', 'columns', 'constraints', 'indexes',
  'application_types', 'policies', 'routines', 'table_and_relation_grants', 'explicit_column_grants',
  'routine_execution_grants', 'triggers', 'default_acls', 'role_memberships',
  'roles', 'schema_inventory', 'realtime_publications', 'publication_tables', 'extensions', 'pgvector_columns', 'pgvector_indexes'];
const references = new Map();
try {
  const catalog = await load('live-catalog.json', 'catalog_metadata');
  const buckets = await load('live-storage.json', 'storage_buckets');
  if (!catalog || !sections.every((key) => Array.isArray(catalog[key]))) {
    throw new Error('live-catalog.json: expected metadata sections are missing');
  }
  if (!Array.isArray(buckets)) throw new Error('live-storage.json: expected bucket array');
  for (const dir of ['app', 'lib', 'hooks', 'components', 'context', 'features', 'services', 'repositories', 'ai', 'providers']) await collectReferences(dir);
  const scope = new Set(catalog.application_schema_scope);
  const relations = new Set(catalog.relations.filter((row) => row.schema === 'public').map((row) => row.name));
  const routines = new Set(catalog.routines.filter((row) => row.schema === 'public')
    .map((row) => row.signature.split('(')[0].replace(/^public\./, '')));
  const bucketIds = new Set(buckets.map((row) => row.id));
  const known = { relation: relations, rpc: routines, bucket: bucketIds };
  const applicationRoutines = catalog.routines.filter((row) => row.schema === 'public' && row.owner === 'postgres');
  const applicationRelations = catalog.relations.filter((row) => scope.has(row.schema) && row.owner === 'postgres');
  const applicationNames = new Set(applicationRelations.map((row) => `${row.schema}.${row.name}`));
  const sectionFingerprints = Object.fromEntries(sections.map((key) => [
    key, createHash('sha256').update(JSON.stringify(catalog[key].map((row) => JSON.stringify(row)).sort())).digest('hex'),
  ]));
  const summary = {
    sectionFingerprints,
    applicationRoutineSignatures: applicationRoutines.map((row) => row.signature),
    applicationGrantCounts: catalog.table_and_relation_grants.filter((row) => applicationNames.has(
      `${row.schema_name}.${row.relation_name}`
    )).reduce((counts, row) => {
      const key = `${row.grantee}:${row.privilege_type}`;
      counts[key] = (counts[key] || 0) + 1;
      return counts;
    }, {}),
    bucketConfiguration: buckets,
    sha256: createHash('sha256').update(JSON.stringify([catalog, buckets])).digest('hex'),
    sections: Object.fromEntries(sections.map((key) => [key, catalog[key].length])),
    relationsInApplicationSchemaScope: catalog.relations.filter((row) => scope.has(row.schema))
      .map((row) => ({ schema: row.schema, name: row.name, kind: row.kind, rls: row.rls_enabled })),
    sourceReferences: Array.from(references, ([key, locations]) => {
      const [kind, name] = key.split(':');
      return { kind, name, presentInExport: known[kind].has(name), locations };
    }),
  };
  if (process.argv.includes('--application-catalog')) {
    const ownedRelation = (schema, name) => applicationNames.has(`${schema}.${name}`);
    const routineNames = new Set(applicationRoutines.map((row) => `${row.schema}.${row.signature}`));
    const details = {
      ...summary,
      relations: applicationRelations,
      columns: catalog.columns.filter((row) => ownedRelation(row.schema_name, row.relation_name)),
      constraints: catalog.constraints.filter((row) => ownedRelation(row.schema, row.relation)),
      indexes: catalog.indexes.filter((row) => ownedRelation(row.schema_name, row.relation_name)),
      types: catalog.application_types.filter((row) => scope.has(row.schema)),
      policies: catalog.policies.filter((row) =>
        ownedRelation(row.schemaname, row.tablename) || row.schemaname === 'storage' || row.schemaname === 'realtime'),
      triggers: catalog.triggers.filter((row) =>
        ownedRelation(row.schema_name, row.relation_name) || routineNames.has(`public.${row.function}`)),
      routines: applicationRoutines,
      relationGrants: catalog.table_and_relation_grants.filter((row) => ownedRelation(row.schema_name, row.relation_name)),
      columnGrants: catalog.explicit_column_grants.filter((row) => ownedRelation(row.schema_name, row.relation_name)),
      routineGrants: catalog.routine_execution_grants.filter((row) => routineNames.has(`${row.schema_name}.${row.signature}`)),
      defaultAcls: catalog.default_acls,
      roleMemberships: catalog.role_memberships,
      publications: catalog.realtime_publications,
      publicationTables: catalog.publication_tables,
      extensions: catalog.extensions,
    };
    console.log(JSON.stringify(details, null, 2));
  } else {
    console.log(JSON.stringify(summary, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
