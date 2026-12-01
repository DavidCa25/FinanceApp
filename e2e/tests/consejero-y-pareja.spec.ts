import { expect, type Page, test } from '@playwright/test';
import {
  createHouseholdWithToken,
  createTestUser,
  deleteTestUsers,
  joinPartner,
  localJobSecret,
  recordSharedExpense,
  signInContext,
  type TestUser,
} from '../support/supabase-users';

/** Fase 3 de punta a punta: consejero que aprende, widget, tarea diaria, saldos y patrimonio. */
test.describe.configure({ mode: 'serial' });

const API = 'http://127.0.0.1:8000/api';
let david: TestUser;
let ana: TestUser;
let token = '';
let davidPage: Page;
let anaPage: Page;

test.beforeAll(async ({ browser }) => {
  david = await createTestUser('David');
  ana = await createTestUser('Ana');
  token = await createHouseholdWithToken(david, 'Casa Fase 3');
  await joinPartner(david, ana);
  for (const [user, assign] of [
    [
      david,
      (page: Page) => {
        davidPage = page;
      },
    ],
    [
      ana,
      (page: Page) => {
        anaPage = page;
      },
    ],
  ] as const) {
    const context = await browser.newContext();
    await signInContext(context, user);
    assign(await context.newPage());
  }
});

test.afterAll(async () => {
  await deleteTestUsers([david, ana].filter(Boolean));
});

test('el consejo del día es el mismo en la app y en el widget, y aprende de la respuesta', async ({
  request,
}) => {
  await davidPage.goto('/consejero');
  await expect(davidPage.getByText('Consejo del día')).toBeVisible();
  const widget = await request.get(`${API}/widget`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(widget.status()).toBe(200);
  const { tip } = (await widget.json()) as { tip: { title: string } };
  await expect(davidPage.getByText(tip.title, { exact: true }).first()).toBeVisible();

  await davidPage.getByRole('radio', { name: 'Me sirvió' }).click();
  await expect(davidPage.getByText('Anotado: te mostraremos más de este tema.')).toBeVisible();
});

test('la tarea diaria genera el consejo de la pareja', async ({ request }) => {
  const job = await request.post(`${API}/jobs/daily`, {
    headers: { 'x-nido-job': localJobSecret() },
  });
  expect(job.status()).toBe(200);
  expect((await job.json()).tips).toBeGreaterThanOrEqual(2);
  await anaPage.goto('/');
  await expect(anaPage.getByText('Consejo del día')).toBeVisible();
});

test('saldo entre ustedes: Ana le debe la mitad del súper y quedan a mano', async () => {
  await recordSharedExpense(david, 'Superama', 1_000);
  await anaPage.goto('/saldos');
  await expect(anaPage.getByText('Ana le debe a David')).toBeVisible();
  await expect(anaPage.getByText('$500')).toBeVisible();
  await anaPage.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(anaPage.getByText('Están a mano')).toBeVisible();
  await davidPage.goto('/saldos');
  await expect(davidPage.getByText('Ana le pagó a David')).toBeVisible();
});

test('patrimonio con inversiones y planes de aguinaldo', async () => {
  await davidPage.goto('/patrimonio');
  await davidPage.getByLabel('Nombre').fill('CETES 28 días');
  await davidPage.getByLabel('Valor actual ($)').fill('25000');
  await davidPage.getByRole('button', { name: 'Guardar inversión' }).click();
  await expect(davidPage.getByText('CETES 28 días · $25,000')).toBeVisible();

  await davidPage.goto('/aguinaldo');
  await davidPage.getByLabel('¿Cuánto les llega? ($)').fill('20000');
  await davidPage.getByRole('button', { name: 'Ver planes' }).click();
  await expect(davidPage.getByText('Salir de deudas')).toBeVisible();
});
