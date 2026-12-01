import { expect, type Page, test } from '@playwright/test';
import {
  createHouseholdWithToken,
  createTestUser,
  deleteTestUsers,
  localJobSecret,
  signInContext,
  type TestUser,
} from '../support/supabase-users';

/**
 * Fase 2 de punta a punta: el sistema aprende un formato de aviso nuevo, no duplica cargos,
 * revisa las reglas y avisa, y publica el calendario para iCloud.
 */
test.describe.configure({ mode: 'serial' });

const API = 'http://127.0.0.1:8000/api';
let david: TestUser;
let token = '';
let page: Page;

const notify = (request: import('@playwright/test').APIRequestContext, body: string) =>
  request.post(`${API}/ingest/notification`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { app: 'Plata', title: 'Plata', body },
  });

test.beforeAll(async ({ browser }) => {
  david = await createTestUser('David');
  token = await createHouseholdWithToken(david, 'Casa Fase 2');
  const context = await browser.newContext();
  await signInContext(context, david);
  page = await context.newPage();
});

test.afterAll(async () => {
  if (david) await deleteTestUsers([david]);
});

test('un aviso que no entendemos se enseña una vez y los siguientes llegan solos', async ({
  request,
}) => {
  const first = await notify(request, 'Gastaste $120.00 - CINEPOLIS');
  expect(await first.json()).toEqual({ status: 'unrecognized' });

  await page.goto('/bandeja');
  await expect(page.getByText('Avisos por enseñar')).toBeVisible();
  await page.getByRole('button', { name: 'Enseñar formato' }).click();
  await page.getByRole('radio', { name: '$120.00' }).click();
  await page.getByRole('radio', { name: 'Comercio' }).click();
  await page.getByRole('radio', { name: 'CINEPOLIS' }).click();
  await page.getByRole('button', { name: 'Aprender este formato' }).click();
  await expect(page.getByText('Listo: 1 aviso pasó a tu bandeja.')).toBeVisible();

  // El siguiente aviso del mismo banco ya se entiende en el servidor.
  const next = await notify(request, 'Gastaste $89.50 - STARBUCKS ROMA');
  expect((await next.json()).status).toBe('pending');

  await page.goto('/bandeja');
  await expect(page.getByText('CINEPOLIS')).toBeVisible();
  await expect(page.getByText('STARBUCKS ROMA')).toBeVisible();
  await page.getByRole('button', { name: 'Aceptar todo' }).click();
  await expect(page.getByText('Todo al día')).toBeVisible();
});

test('el mismo cargo por dos caminos no se duplica', async ({ request }) => {
  const body = 'Compra por $850.00 en PAYU *GOOGLE CLOUD con tu tarjeta terminación 8507';
  const first = await request.post(`${API}/ingest/notification`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { app: 'Stori', body },
  });
  const viaEmail = await request.post(`${API}/ingest/email`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { from: 'Stori', subject: 'Tu compra', body },
  });
  const { transactionId } = await first.json();
  expect(await viaEmail.json()).toEqual({ status: 'duplicate', transactionId });
  await page.goto('/bandeja');
  await expect(page.getByText('PAYU *GOOGLE CLOUD')).toHaveCount(1);
});

test('las reglas detectan los gastos hormiga y avisan', async ({ request }) => {
  await page.goto('/reglas');
  await page.getByLabel('Tope de gastos hormiga por quincena ($)').fill('100');
  await page.getByRole('button', { name: 'Guardar reglas' }).click();
  await expect(page.getByText('Reglas guardadas.')).toBeVisible();

  const job = await request.post(`${API}/jobs/alerts`, {
    headers: { 'x-nido-job': localJobSecret() },
  });
  expect(job.status()).toBe(200);
  expect((await job.json()).newAlerts).toBeGreaterThanOrEqual(1);

  await page.goto('/');
  await page.getByRole('button', { name: /aviso(s)? nuevo/ }).click();
  await expect(page.getByText('Gastos hormiga arriba del tope')).toBeVisible();
});

test('cumpleaños y quincenas en el calendario de iCloud', async ({ request }) => {
  await page.goto('/cumpleanos');
  await page.getByLabel('Nombre').fill('Mamá');
  await page.getByLabel('Fecha de nacimiento').fill('1968-05-10');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await expect(page.getByText('Mamá')).toBeVisible();

  await page.goto('/calendario');
  await page.getByRole('button', { name: 'Crear liga del calendario' }).click();
  const webcal = (await page.getByText(/^webcal:\/\//).textContent())?.trim() ?? '';
  const ics = await request.get(webcal.replace(/^webcal:/, 'http:'));
  expect(ics.status()).toBe(200);
  const body = await ics.text();
  expect(body).toContain('SUMMARY:🎂 Mamá');
  expect(body).toContain('SUMMARY:💰 Día de pago');
});
