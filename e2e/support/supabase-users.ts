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

const userClient = (user: TestUser) => {
  const { url, publishableKey } = localSupabase();
  return createClient(url, publishableKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${user.session.access_token}` } },
  });
};

/** Hogar y clave de atajo listos sin pasar por la pantalla (la creación ya se prueba en la fase 1). */
export const createHouseholdWithToken = async (user: TestUser, name: string): Promise<string> => {
  const client = userClient(user);
  const household = await client.rpc('create_household', { p_name: name });
  if (household.error) throw household.error;
  const token = await client.rpc('create_ingest_token', { p_name: 'iPhone E2E' });
  if (token.error) throw token.error;
  return token.data as string;
};

type SecretRow = { secret: string };

/** Secreto con el que pg_cron llama a la tarea de avisos (solo existe en la base de datos). */
export const localJobSecret = (): string => {
  // `--agent no`: la CLI cambia el formato si cree que la usa un agente; así siempre es un arreglo.
  const output = execFileSync(
    'npx',
    [
      'supabase',
      'db',
      'query',
      'select secret from private.job_settings',
      '-o',
      'json',
      '--agent',
      'no',
    ],
    { cwd: resolve(__dirname, '../..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const parsed = JSON.parse(output) as SecretRow[] | { rows: SecretRow[] };
  const rows = Array.isArray(parsed) ? parsed : parsed.rows;
  const secret = rows[0]?.secret;
  if (!secret) throw new Error('No hay secreto de tareas en la base local.');
  return secret;
};

/** Une a la pareja al hogar de otra persona con un código de invitación real. */
export const joinPartner = async (owner: TestUser, partner: TestUser): Promise<void> => {
  const invite = await userClient(owner).rpc('create_household_invite');
  if (invite.error) throw invite.error;
  const code = (invite.data as Array<{ code: string }>)[0]?.code ?? '';
  const joined = await userClient(partner).rpc('join_household', { p_code: code });
  if (joined.error) throw joined.error;
};

/** Gasto confirmado y compartido, registrado como lo haría la app. */
export const recordSharedExpense = async (user: TestUser, merchant: string, pesos: number) => {
  const client = userClient(user);
  const member = await client
    .from('household_members')
    .select('household_id')
    .eq('user_id', user.id)
    .single();
  if (member.error) throw member.error;
  const inserted = await client.from('transactions').insert({
    household_id: member.data.household_id,
    amount_cents: pesos * 100,
    merchant,
    category_id: 'groceries',
    status: 'confirmed',
    split: 'equal',
    visibility: 'shared',
  });
  if (inserted.error) throw inserted.error;
};
