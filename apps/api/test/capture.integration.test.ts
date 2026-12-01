import { RunAlertsJob, RunDailyJob } from '@nido/application';
import {
  createSupabaseAlertsJobPorts,
  createSupabaseDailyJobPorts,
  createSystemClock,
  createVapidKeyStore,
} from '@nido/infrastructure';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerApp } from '../src/composition';

/** Captura, avisos y calendario contra el Supabase local. Se omite sin variables SUPABASE_TEST_*. */
const url = process.env.SUPABASE_TEST_URL ?? '';
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? '';
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY ?? '';
const hasLocalSupabase = Boolean(url && publishableKey && secretKey);

describe.skipIf(!hasLocalSupabase)('captura y avisos contra Supabase local', () => {
  const email = `captura-${Date.now()}@test.mx`;
  const password = 'prueba-segura-123';
  let admin: SupabaseClient;
  let user: SupabaseClient;
  let userId = '';
  let householdId = '';
  let token = '';
  const app = () => createServerApp({ supabaseUrl: url, serviceKey: secretKey });
  const post = (path: string, body: unknown) =>
    app().request(path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    admin = createClient(url, secretKey, { auth: { persistSession: false } });
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    userId = created.data.user.id;
    user = createClient(url, publishableKey, { auth: { persistSession: false } });
    const signIn = await user.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    const household = await user.rpc('create_household', { p_name: 'Casa' });
    if (household.error) throw household.error;
    householdId = household.data as string;
    const card = await user.from('accounts').insert({
      household_id: householdId,
      kind: 'credit',
      name: 'Stori',
      last4: '8507',
      credit_limit_cents: 1_000_000,
      statement_day: 1,
    });
    if (card.error) throw card.error;
    const issued = await user.rpc('create_ingest_token', { p_name: 'iPhone' });
    if (issued.error) throw issued.error;
    token = issued.data as string;
  });

  afterAll(async () => {
    if (userId) await admin.auth.admin.deleteUser(userId);
  });

  it('notificación → pendiente con su tarjeta; repetida → no se duplica', async () => {
    const body = {
      app: 'Stori',
      body: 'Compra por $850.00 en PAYU *GOOGLE CLOUD con tu tarjeta terminación 8507',
    };
    const first = await post('/api/ingest/notification', body);
    expect(first.status).toBe(201);
    const { transactionId } = (await first.json()) as { transactionId: string };
    const again = await post('/api/ingest/notification', body);
    expect(await again.json()).toEqual({ status: 'duplicate', transactionId });

    const pending = await user
      .from('transactions')
      .select('merchant, card_last4, account_id, status, source');
    expect(pending.data).toHaveLength(1);
    expect(pending.data?.[0]).toMatchObject({
      merchant: 'PAYU *GOOGLE CLOUD',
      card_last4: '8507',
      status: 'pending',
      source: 'notification',
    });
    expect(pending.data?.[0]?.account_id).not.toBeNull();
  });

  it('lo no reconocido le aparece a su dueño para enseñar el formato', async () => {
    await post('/api/ingest/notification', {
      app: 'Plata',
      body: 'Plata: gastaste 120.00 MXN en CINEPOLIS',
    });
    const events = await user
      .from('raw_events')
      .select('status, source, message')
      .eq('status', 'unrecognized');
    expect(events.data).toEqual([
      {
        status: 'unrecognized',
        source: 'Plata',
        message: 'Plata: gastaste 120.00 MXN en CINEPOLIS',
      },
    ]);
  });

  it('la tarea de avisos guarda el aviso una sola vez por periodo', async () => {
    await user.from('transactions').update({ status: 'confirmed' }).eq('status', 'pending');
    await user.from('rule_settings').upsert({ household_id: householdId, card_limit_percent: 5 });
    const clock = createSystemClock();
    const ports = createSupabaseAlertsJobPorts(admin, clock, {
      pushSubject: url,
      vapidKeys: createVapidKeyStore(admin),
    });
    const job = new RunAlertsJob(ports);
    const countMine = async () =>
      (await user.from('alerts').select('id', { count: 'exact', head: true })).count ?? 0;
    expect((await job.execute()).ok).toBe(true);
    const afterFirst = await countMine();
    expect(afterFirst).toBeGreaterThanOrEqual(1);
    // Otra corrida en el mismo periodo no repite los avisos de este hogar.
    expect((await job.execute()).ok).toBe(true);
    expect(await countMine()).toBe(afterFirst);
    const alerts = await user
      .from('alerts')
      .select('rule_id, title')
      .eq('rule_id', 'card-near-limit');
    expect(alerts.data?.[0]?.title).toBe('Stori al 9 % del límite');
  });

  it('las llaves de push se generan una vez y la llave pública se puede pedir', async () => {
    const response = await app().request('/api/push/public-key');
    const { publicKey } = (await response.json()) as { publicKey: string };
    expect(publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    const again = (await (await app().request('/api/push/public-key')).json()) as {
      publicKey: string;
    };
    expect(again.publicKey).toBe(publicKey);
  });

  it('el calendario de iCloud responde con la liga privada', async () => {
    await user
      .from('people')
      .insert({ household_id: householdId, name: 'Mamá', birth_month: 5, birth_day: 10 });
    const link = await user.rpc('create_calendar_token');
    const response = await app().request(`/api/calendar/${link.data as string}.ics`);
    expect(response.status).toBe(200);
    const ics = await response.text();
    expect(ics).toContain('SUMMARY:🎂 Mamá');
    expect(ics).toContain('SUMMARY:💰 Día de pago');
  });

  it('el widget y la tarea diaria comparten el mismo consejo del día, y se puede responder', async () => {
    const widget = await app().request('/api/widget', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(widget.status).toBe(200);
    const body = (await widget.json()) as { tip: { title: string }; daysLeft: number };
    expect(body.daysLeft).toBeGreaterThan(0);

    const clock = createSystemClock();
    const job = new RunDailyJob(
      createSupabaseDailyJobPorts(admin, clock, {
        pushSubject: url,
        vapidKeys: createVapidKeyStore(admin),
      }),
    );
    const report = await job.execute();
    expect(report.ok).toBe(true);

    const tips = await user.from('daily_tips').select('id, title');
    expect(tips.data).toHaveLength(1);
    expect(tips.data?.[0]?.title).toBe(body.tip.title);
    const answered = await user
      .from('daily_tips')
      .update({ feedback: 'helpful', feedback_at: new Date().toISOString() })
      .eq('id', tips.data?.[0]?.id ?? '');
    expect(answered.error).toBeNull();
    const snapshot = await user.from('net_worth_snapshots').select('month');
    expect(snapshot.data?.length).toBeGreaterThanOrEqual(1);
  });

  it('el pago a la tarjeta es transferencia y los MSI del estado de cuenta no se duplican', async () => {
    const payment = await post('/api/ingest/notification', {
      app: 'Stori',
      body: 'Recibimos tu pago de $3,000.00 a tu tarjeta terminación 8507',
    });
    expect((await payment.json()).status).toBe('pending');
    const transfers = await user
      .from('transactions')
      .select('kind, account_id, transfer_account_id')
      .eq('kind', 'transfer');
    expect(transfers.data?.[0]).toMatchObject({ kind: 'transfer', account_id: null });
    expect(transfers.data?.[0]?.transfer_account_id).not.toBeNull();

    const statement = { app: 'Stori', text: '10/11/2026 PANTALLA SAMSUNG 03/12 MSI $1,000.00' };
    const first = await post('/api/ingest/statement', statement);
    expect((await first.json()).installments).toBe(1);
    const again = await post('/api/ingest/statement', statement);
    expect((await again.json()).installments).toBe(0);
    const plans = await user
      .from('installment_plans')
      .select('description, total_cents, months, source');
    expect(plans.data).toEqual([
      { description: 'PANTALLA SAMSUNG', total_cents: 1_200_000, months: 12, source: 'statement' },
    ]);
  });
});
