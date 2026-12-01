import { expect, type Page, test } from '@playwright/test';
import {
  createHouseholdWithToken,
  createTestUser,
  deleteTestUsers,
  recordSharedExpense,
  signInContext,
  type TestUser,
} from '../support/supabase-users';

/** Cada quien creó su propio hogar: Beto se une al de Ana llevando sus gastos. */
test.describe.configure({ mode: 'serial' });

const INVITE_CODE_LABEL = /^Código [A-Z0-9]( [A-Z0-9]){5}$/;
let ana: TestUser;
let beto: TestUser;
let anaPage: Page;
let betoPage: Page;

test.beforeAll(async ({ browser }) => {
  ana = await createTestUser('Ana');
  beto = await createTestUser('Beto');
  await createHouseholdWithToken(ana, 'Casa de Ana');
  await createHouseholdWithToken(beto, 'Casa de Beto');
  await recordSharedExpense(beto, 'Tacos de canasta', 240);

  const anaContext = await browser.newContext();
  await signInContext(anaContext, ana);
  anaPage = await anaContext.newPage();
  const betoContext = await browser.newContext();
  await signInContext(betoContext, beto);
  betoPage = await betoContext.newPage();
});

test.afterAll(async () => {
  await deleteTestUsers([ana, beto].filter(Boolean));
});

test('Beto se une al hogar de Ana con su gasto y Ana lo ve compartido', async () => {
  await anaPage.goto('/movimientos');
  await expect(anaPage.getByText('Tacos de canasta')).toHaveCount(0);

  await anaPage.goto('/pareja');
  await anaPage.getByRole('button', { name: 'Generar código' }).click();
  const code = (await anaPage.getByLabel(INVITE_CODE_LABEL).textContent()) ?? '';
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  await betoPage.goto('/pareja');
  await expect(betoPage.getByText('¿Tu pareja ya tiene su propio hogar en Nido?')).toBeVisible();
  await betoPage.getByLabel('Código de tu pareja').fill(code);
  await betoPage.getByRole('button', { name: 'Unirme al hogar de mi pareja' }).click();
  await expect(betoPage.getByText(/lo privado sigue privado/)).toBeVisible();
  await betoPage.getByRole('button', { name: 'Sí, unirme' }).click();
  await expect(betoPage.getByText('Ana', { exact: true })).toBeVisible();
  await expect(betoPage.getByText('Casa de Ana').first()).toBeVisible();

  await anaPage.goto('/movimientos');
  await expect(anaPage.getByText('Tacos de canasta')).toBeVisible();
});
