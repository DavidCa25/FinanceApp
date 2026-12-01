import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerApp } from '../src/composition';

/**
 * Integración real contra el Supabase local (`supabase start`): base de datos, RLS, RPCs y la API.
 * Se omite si no hay Supabase local (variables SUPABASE_TEST_*).
 */
const url = process.env.SUPABASE_TEST_URL;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;
const hasLocalSupabase = Boolean(url && publishableKey && secretKey);

describe.skipIf(!hasLocalSupabase)('ingesta de Apple Pay contra Supabase local', () => {
  const email = `ingest-${Date.now()}@test.mx`;
  const password = 'prueba-segura-123';
  let admin: SupabaseClient;
  let user: SupabaseClient;
  let userId = '';
  let token = '';

  beforeAll(async () => {
    admin = createClient(url ?? '', secretKey ?? '', { auth: { persistSession: false } });
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: 'Prueba' },
    });
    if (created.error) throw created.error;
    userId = created.data.user.id;

    user = createClient(url ?? '', publishableKey ?? '', { auth: { persistSession: false } });
    const signIn = await user.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;

    const household = await user.rpc('create_household', { p_name: 'Casa de prueba' });
    if (household.error) throw household.error;
    const account = await user.from('accounts').insert({
      household_id: household.data,
      kind: 'credit',
      name: 'BBVA Azul',
      wallet_name: 'BBVA Azul',
      credit_limit_cents: 4_500_000,
    });
    if (account.error) throw account.error;
    const issued = await user.rpc('create_ingest_token', { p_name: 'iPhone de prueba' });
    if (issued.error) throw issued.error;
    token = issued.data as string;
  });

  afterAll(async () => {
    if (userId) await admin.auth.admin.deleteUser(userId);
  });

  it('el pago llega a la bandeja del dueño del token, con su tarjeta y categoría', async () => {
    const app = createServerApp({ supabaseUrl: url ?? '', serviceKey: secretKey ?? '' });
    const response = await app.request('/api/ingest/apple-pay', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: '$1,184.00',
        merchant: 'Superama Del Valle',
        card: 'bbva azul',
      }),
    });
    expect(response.status).toBe(201);
    const { transactionId } = (await response.json()) as { transactionId: string };

    const { data, error } = await user
      .from('transactions')
      .select(
        'status, amount_cents, merchant, category_id, source, account_id, accounts!transactions_account_id_fkey(name)',
      )
      .eq('id', transactionId)
      .single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      status: 'pending',
      amount_cents: 118_400,
      merchant: 'Superama Del Valle',
      category_id: 'groceries',
      source: 'apple_pay',
      accounts: { name: 'BBVA Azul' },
    });

    const raw = await user
      .from('raw_events')
      .select('channel, transaction_id')
      .eq('transaction_id', transactionId);
    expect(raw.data).toEqual([{ channel: 'apple_pay', transaction_id: transactionId }]);
  });

  it('un token revocado deja de funcionar', async () => {
    const tokens = await user.from('ingest_tokens').select('id');
    await user
      .from('ingest_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', tokens.data?.[0]?.id);
    const app = createServerApp({ supabaseUrl: url ?? '', serviceKey: secretKey ?? '' });
    const response = await app.request('/api/ingest/apple-pay', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: '10', merchant: 'x' }),
    });
    expect(response.status).toBe(401);
  });
});
