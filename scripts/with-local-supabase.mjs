// Ejecuta un comando con las variables del Supabase local (`supabase start` debe estar corriendo).
// Uso: node scripts/with-local-supabase.mjs <comando> [args...]
import { execFileSync, spawnSync } from 'node:child_process';

const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8' }),
);
const env = {
  ...process.env,
  SUPABASE_TEST_URL: status.API_URL,
  SUPABASE_TEST_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_TEST_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
};
const [command, ...args] = process.argv.slice(2);
const result = spawnSync(command, args, {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
