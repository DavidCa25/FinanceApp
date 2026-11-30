// Levanta la Edge Function empaquetada en Deno, apuntando al Supabase local.
import { execFileSync, spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const port = process.argv[2] ?? '8000';
const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { cwd: repo, encoding: 'utf8' }),
);

const deno = spawn(
  'npx',
  [
    'deno',
    'run',
    '--allow-net',
    '--allow-env',
    '--allow-read',
    '--allow-sys',
    'supabase/functions/api/index.js',
  ],
  {
    cwd: repo,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: port,
      SUPABASE_URL: status.API_URL,
      SUPABASE_SERVICE_ROLE_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
    },
  },
);
deno.on('exit', (code) => process.exit(code ?? 1));
