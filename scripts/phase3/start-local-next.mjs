import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const stage = process.env.FOCUSROOM_STAGE_DIR || join(homedir(), 'focusroom-phase2-stage');
let status;
try {
  const binding = execFileSync('docker', ['port', 'supabase_kong_focusroom-phase2-stage'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (!/->[^\n]*:54321$/m.test(binding)) throw new Error('Wrong local gateway');
  status = parseEnv(execFileSync('supabase', ['status', '--workdir', stage, '-o', 'env'], {
    encoding: 'utf8', env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'ignore'],
  }));
  const api = new URL(status.API_URL || status.SUPABASE_URL || status.PROJECT_URL);
  const db = new URL(status.DB_URL || status.DATABASE_URL);
  const local = (url) => ['127.0.0.1', 'localhost'].includes(url.hostname) && !url.search && !url.hash;
  if (!local(api) || api.protocol !== 'http:' || api.port !== '54321' || api.pathname !== '/' ||
      api.username || api.password || !local(db) || db.protocol !== 'postgresql:' ||
      db.port !== '54322' || db.pathname !== '/postgres') throw new Error('Wrong loopback endpoint');
} catch {
  throw new Error('Start the existing local FocusRoom Supabase stack and run this from Mac Terminal.');
}

const publishable = status.PUBLISHABLE_KEY || status.ANON_KEY;
const service = status.SERVICE_ROLE_KEY || status.SECRET_KEY;
if (!publishable || !service || publishable === service) throw new Error('Local Supabase keys unavailable.');

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== '--production')) {
  throw new Error('Usage: node scripts/phase3/start-local-next.mjs [--production]');
}
const production = args[0] === '--production';
const cwd = fileURLToPath(new URL('../../', import.meta.url));
const next = fileURLToPath(new URL('../../node_modules/next/dist/bin/next', import.meta.url));
const env = {
  ...process.env,
  NODE_ENV: production ? 'production' : 'development',
  FOCUSROOM_NEXT_DIST_DIR: production ? '.next-phase3-browser' : '.next',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: publishable,
  SUPABASE_SERVICE_ROLE_KEY: service,
  FOCUSROOM_APP_ORIGIN: 'http://127.0.0.1:3000',
  FOCUSROOM_AUTH_SECRET: randomBytes(32).toString('hex'),
  NEXT_TELEMETRY_DISABLED: '1',
  GEMINI_API_KEY: '',
};
let child;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    child?.kill(signal);
    process.exitCode = signal === 'SIGINT' ? 130 : 143;
  });
}
function runNext(command) {
  return new Promise((resolve, reject) => {
    child = spawn(process.execPath, [next, ...command], { cwd, env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      child = undefined;
      resolve(code ?? (signal === 'SIGINT' ? 130 : 1));
    });
  });
}
if (production) {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', () => reject(new Error('Stop the existing Next.js process on port 3000 before starting browser verification.')));
    probe.listen(3000, '127.0.0.1', () => probe.close(resolve));
  });
  const built = await runNext(['build']);
  if (built !== 0 || process.exitCode) process.exit(built || process.exitCode);
}
process.exitCode = await runNext([production ? 'start' : 'dev', '--hostname', '127.0.0.1', '--port', '3000']);
