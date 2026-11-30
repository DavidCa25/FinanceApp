import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { BrowserContext } from '@playwright/test';
import { createClient, type Session } from '@supabase/supabase-js';

interface LocalSupabase {
  readonly url: string;
  readonly publishableKey: string;
  readonly secretKey: string;
}

let cached: LocalSupabase | null = null;

export const localSupabase = (): LocalSupabase => {
  if (cached) return cached;
  const status = JSON.parse(
    execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      cwd: resolve(__dirname, '../..'),
      encoding: 'utf8',
    }),
  );
  cached = {
    url: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
    secretKey: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  };
  return cached;
};

export interface TestUser {
  readonly id: string;
  readonly name: string;
  readonly session: Session;
}

/** Crea un usuario real en Supabase local y abre sesión (en producción se entra con Google). */
export const createTestUser = async (name: string): Promise<TestUser> => {
  const { url, publishableKey, secretKey } = localSupabase();
  const admin = createClient(url, secretKey, { auth: { persistSession: false } });
  const email = `${name.toLowerCase()}-${Date.now()}@e2e.mx`;
  const password = 'e2e-clave-segura';
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (created.error) throw created.error;
  const client = createClient(url, publishableKey, { auth: { persistSession: false } });
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error || !signIn.data.session) throw signIn.error ?? new Error('sin sesión');
  return { id: created.data.user.id, name, session: signIn.data.session };
};

export const deleteTestUsers = async (users: readonly TestUser[]) => {
  const { url, secretKey } = localSupabase();
  const admin = createClient(url, secretKey, { auth: { persistSession: false } });
  for (const user of users) await admin.auth.admin.deleteUser(user.id);
};

/** Guarda la sesión donde la busca supabase-js en el navegador antes de que cargue la app. */
export const signInContext = async (context: BrowserContext, user: TestUser) => {
  const storageKey = `sb-${new URL(localSupabase().url).hostname.split('.')[0]}-auth-token`;
  await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [
    storageKey,
    JSON.stringify(user.session),
  ] as const);
};
