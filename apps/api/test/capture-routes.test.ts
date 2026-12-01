import { describe, expect, it } from 'vitest';
import { buildTestApp, CALENDAR_TOKEN, JOB_SECRET, postJson, TOKEN } from './test-app';

describe('rutas de captura', () => {
  it('POST /ingest/notification deja el cargo pendiente', async () => {
    const { app, recorded } = buildTestApp();
    const response = await postJson(app, '/api/ingest/notification', {
      app: 'BBVA México',
      title: 'Compra aprobada',
      body: 'Compra aprobada por $1,184.50 en SUPERAMA con la tarjeta de crédito terminada en 2210',
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: 'pending', transactionId: 'tx-1' });
    expect(recorded.captured[0]).toMatchObject({
      merchant: 'SUPERAMA',
      cardLast4: '2210',
      source: 'notification',
    });
  });

  it('una notificación que no es de compra responde 201 «unrecognized» (se puede enseñar)', async () => {
    const { app, recorded } = buildTestApp();
    const response = await postJson(app, '/api/ingest/notification', {
      app: 'Plata',
      body: 'Tu tarjeta va en camino',
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: 'unrecognized' });
    expect(recorded.events[0]).toMatchObject({ status: 'unrecognized', source: 'Plata' });
  });

  it('SMS, correo, captura, estado y ticket usan la misma tubería', async () => {
    const { app, recorded } = buildTestApp();
    const responses = await Promise.all([
      postJson(app, '/api/ingest/sms', {
        sender: '22621',
        message: 'Banamex: Compra por $45.00 en OXXO con tu tarjeta terminación 1111',
      }),
      postJson(app, '/api/ingest/email', {
        from: 'Stori',
        subject: 'Tu compra',
        body: 'Cargo por $99.00 en NETFLIX.COM',
      }),
      postJson(app, '/api/ingest/screenshot', { app: 'Plata', text: 'UBER *TRIP\n-$85.40' }),
      postJson(app, '/api/ingest/statement', { text: '03/11/2026 SPOTIFY $129.00' }),
      postJson(app, '/api/ingest/receipt', { text: 'FARMACIA SAN PABLO\nTOTAL $90.00' }),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 201, 201, 201, 201]);
    expect(recorded.captured).toHaveLength(5);
  });

  it('sin texto o sin token no entra nada', async () => {
    const { app, recorded } = buildTestApp();
    expect((await postJson(app, '/api/ingest/sms', { sender: 'x' })).status).toBe(422);
    expect((await postJson(app, '/api/ingest/receipt', { text: 'TOTAL $1' }, {})).status).toBe(401);
    expect(recorded.captured).toHaveLength(0);
  });
});

describe('rutas de servicio', () => {
  it('la tarea de avisos solo corre con el secreto de la base de datos', async () => {
    const { app, recorded } = buildTestApp();
    expect((await postJson(app, '/api/jobs/alerts', {}, { 'x-nido-job': 'otro' })).status).toBe(
      401,
    );
    const response = await postJson(app, '/api/jobs/alerts', {}, { 'x-nido-job': JOB_SECRET });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ households: 0, newAlerts: 0, pushesSent: 0 });
    expect(recorded.jobs).toBe(1);
  });

  it('entrega la llave pública de push', async () => {
    const { app } = buildTestApp();
    expect(await (await app.request('/api/push/public-key')).json()).toEqual({
      publicKey: 'BPublica',
    });
  });

  it('el calendario responde .ics solo con una liga válida', async () => {
    const { app } = buildTestApp();
    const response = await app.request(`/api/calendar/${CALENDAR_TOKEN}.ics`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/calendar');
    expect(await response.text()).toContain('💰 Día de pago');
    expect((await app.request(`/api/calendar/cal_${'b'.repeat(48)}.ics`)).status).toBe(404);
    expect((await app.request('/api/calendar/cualquier-cosa')).status).toBe(404);
  });
});

describe('consejo diario y widget', () => {
  it('la tarea diaria también pide el secreto', async () => {
    const { app } = buildTestApp();
    expect((await postJson(app, '/api/jobs/daily', {}, {})).status).toBe(401);
    const response = await postJson(app, '/api/jobs/daily', {}, { 'x-nido-job': JOB_SECRET });
    expect(await response.json()).toEqual({ households: 0, tips: 0, pushesSent: 0 });
  });

  it('el widget responde el disponible y el consejo del día con la clave del iPhone', async () => {
    const { app } = buildTestApp();
    expect((await app.request('/api/widget')).status).toBe(401);
    const response = await app.request('/api/widget', {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      available: number;
      daysLeft: number;
      tip: { title: string };
    };
    expect(body.available).toBe(0);
    expect(body.daysLeft).toBeGreaterThan(0);
    expect(body.tip.title.length).toBeGreaterThan(3);
  });
});
