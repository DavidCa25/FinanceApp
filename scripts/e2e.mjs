// Construye la PWA apuntando al Supabase local y corre Playwright.
import { spawnSync } from 'node:child_process';

const run = (command, args, env = {}) => {
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run('pnpm', ['build:web:e2e'], {
  EXPO_PUBLIC_SUPABASE_URL: process.env.SUPABASE_TEST_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_TEST_PUBLISHABLE_KEY,
  EXPO_PUBLIC_SITE_URL: 'http://localhost:4173',
  // La API corre aparte en Deno (ver e2e/support/serve-api.mjs).
  EXPO_PUBLIC_API_URL: 'http://127.0.0.1:8000/api',
  CI: '1',
});
run('npx', [
  'playwright',
  'test',
  '--config',
  'e2e/playwright.config.ts',
  '--trace',
  'off',
  ...process.argv.slice(2),
]);
