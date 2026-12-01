import { expect, type Page, test } from '@playwright/test';
import {
  createHouseholdWithToken,
  createTestUser,
  deleteTestUsers,
  signInContext,
  type TestUser,
} from '../support/supabase-users';

/** Etapa de cierre de punta a punta, como la usarían en el iPhone. */
test.describe.configure({ mode: 'serial' });

const API = 'http://127.0.0.1:8000/api';
let david: TestUser;
let token = '';
let page: Page;

test.beforeAll(async ({ browser }) => {
  david = await createTestUser('David');
  token = await createHouseholdWithToken(david, 'Casa Cierre');
  const context = await browser.newContext();
  await signInContext(context, david);
  page = await context.newPage();
});

test.afterAll(async () => {
  await deleteTestUsers([david].filter(Boolean)).catch(() => undefined);
});

test('el pago a la tarjeta llega como transferencia, no como gasto', async ({ request }) => {
  const response = await request.post(`${API}/ingest/notification`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { app: 'BBVA', body: 'Recibimos tu pago de $5,000.00 a tu tarjeta terminación 2210' },
  });
  expect((await response.json()).status).toBe('pending');
  await page.goto('/bandeja');
  await expect(page.getByText('Transferencia', { exact: true })).toBeVisible();
});

test('proyecto y categoría propia al registrar un gasto', async () => {
  await page.goto('/proyectos');
  await page.getByLabel('Nombre').fill('Wybix');
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByText('Wybix', { exact: true })).toBeVisible();

  await page.goto('/categorias');
  await page.getByLabel('Nombre').fill('Juliette');
  await page.getByRole('button', { name: 'Crear categoría' }).click();
  await expect(page.getByText('Juliette', { exact: true })).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: 'Registrar gasto' }).click();
  for (const key of ['3', '5', '0'])
    await page.getByRole('button', { name: key, exact: true }).click();
  await page.getByLabel('¿En qué?').fill('Croquetas');
  await page.getByRole('button', { name: /^Categoría:/ }).click();
  await page.getByRole('radio', { name: 'Juliette' }).click();
  await page.getByRole('button', { name: /^Proyecto:/ }).click();
  await page.getByRole('radio', { name: 'Wybix' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  // Se cierra el registro cuando ya se guardó.
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeHidden();

  await page.goto('/proyectos');
  await expect(page.getByText(/Este mes: \$350/)).toBeVisible();
});

test('sin internet el gasto se guarda en el iPhone y se sube al volver la señal', async () => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Registrar gasto' }).click();
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible();
  await page.context().setOffline(true);
  for (const key of ['4', '5']) await page.getByRole('button', { name: key, exact: true }).click();
  await page.getByLabel('¿En qué?').fill('Metro sin señal');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardado sin señal')).toBeVisible();
  await page.context().setOffline(false);
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByRole('heading', { name: 'Hola, David' })).toBeVisible();
  await page.goto('/movimientos');
  await expect(page.getByText('Metro sin señal')).toBeVisible();
});

test('exportar los movimientos y borrar la cuenta', async () => {
  await page.goto('/ajustes');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar movimientos (CSV)' }).click();
  expect((await download).suggestedFilename()).toMatch(/^nido-movimientos-\d{4}-\d{2}-\d{2}\.csv$/);

  await page.getByLabel('Escribe BORRAR para confirmar').fill('BORRAR');
  await page.getByRole('button', { name: 'Borrar mi cuenta para siempre' }).click();
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
});
