import { type Browser, expect, type Page, test } from '@playwright/test';
import {
  createTestUser,
  deleteTestUsers,
  signInContext,
  type TestUser,
} from '../support/supabase-users';

/**
 * Flujos reales de la fase 1: pareja, captura por Apple Pay, registro rápido, privacidad y metas.
 * Se ejecutan en orden porque cada uno construye sobre el hogar creado al inicio.
 */
test.describe.configure({ mode: 'serial' });

const API_URL = 'http://127.0.0.1:8000/api/ingest/apple-pay';
let david: TestUser;
let pareja: TestUser;
let davidPage: Page;
let parejaPage: Page;

const openAs = async (browser: Browser, user: TestUser): Promise<Page> => {
  const context = await browser.newContext();
  await signInContext(context, user);
  const page = await context.newPage();
  await page.goto('/');
  return page;
};

const goToMore = async (page: Page, item: string) => {
  await page.getByRole('tab', { name: 'Más' }).click();
  await page.getByRole('button', { name: item }).click();
};

test.beforeAll(async ({ browser }) => {
  david = await createTestUser('David');
  pareja = await createTestUser('Pareja');
  davidPage = await openAs(browser, david);
  parejaPage = await openAs(browser, pareja);
});

test.afterAll(async () => {
  await deleteTestUsers([david, pareja].filter(Boolean));
});

test('David crea el hogar e invita a su pareja con un código', async () => {
  await expect(davidPage.getByRole('heading', { name: 'Su nido' })).toBeVisible();
  await davidPage.getByLabel('Nombre del hogar').fill('Casa E2E');
  await davidPage.getByRole('button', { name: 'Crear hogar' }).click();
  await expect(davidPage.getByText('Registra tus ingresos')).toBeVisible();

  await goToMore(davidPage, 'Pareja');
  await davidPage.getByRole('button', { name: 'Generar código' }).click();
  const code =
    (await davidPage.getByLabel(/^Código [A-Z0-9]( [A-Z0-9]){5}$/).textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

  await parejaPage.getByLabel('Código de 6 caracteres').fill(code.toLowerCase());
  await parejaPage.getByRole('button', { name: 'Unirme' }).click();
  await expect(parejaPage.getByText('Registra tus ingresos')).toBeVisible();
  await goToMore(parejaPage, 'Pareja');
  await expect(parejaPage.getByText('David', { exact: true })).toBeVisible();
  await expect(parejaPage.getByText('Ya están los dos', { exact: false })).toBeVisible();
});

test('un pago con Apple Pay llega a la bandeja y se confirma con un toque', async ({ request }) => {
  await davidPage.goto('/fuentes');
  await davidPage.getByLabel('Nombre del dispositivo').fill('iPhone E2E');
  await davidPage.getByRole('button', { name: 'Crear clave' }).click();
  const token = (await davidPage.getByText(/^nido_[0-9a-f]{48}$/).textContent())?.trim() ?? '';

  const response = await request.post(API_URL, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      amount: '$89.00',
      merchant: 'STARBUCKS RFMA',
      latitude: '19.43',
      longitude: '-99.16',
      locationLabel: 'Juárez, CDMX',
    },
  });
  expect(response.status()).toBe(201);

  await davidPage.goto('/bandeja');
  await expect(davidPage.getByText('STARBUCKS RFMA')).toBeVisible();
  await expect(davidPage.getByText('Hormiga')).toBeVisible();
  await davidPage.getByRole('button', { name: 'Correcto' }).click();
  await expect(davidPage.getByText('Todo al día')).toBeVisible();

  await davidPage.goto('/movimientos');
  await expect(davidPage.getByText('STARBUCKS RFMA')).toBeVisible();

  // Se corrige el comercio y el monto desde el detalle.
  await davidPage.getByText('STARBUCKS RFMA').click();
  await davidPage.getByLabel('Comercio o concepto').fill('Starbucks Reforma');
  await davidPage.getByLabel('Monto', { exact: true }).fill('98');
  await davidPage.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(davidPage.getByText('Starbucks Reforma')).toBeVisible();
  await expect(davidPage.getByText('STARBUCKS RFMA')).toHaveCount(0);
});

test('registro rápido: lo privado no lo ve la pareja', async () => {
  await davidPage.goto('/');
  await davidPage.getByRole('button', { name: 'Registrar gasto' }).click();
  for (const key of ['5', '0', '0'])
    await davidPage.getByRole('button', { name: key, exact: true }).click();
  await expect(davidPage.getByLabel('Monto $500')).toBeVisible();
  await davidPage.getByLabel('¿En qué?').fill('Regalo sorpresa');
  await davidPage.getByRole('switch', { name: 'Privado' }).click();
  await davidPage.getByRole('button', { name: 'Guardar' }).click();
  await expect(davidPage.getByRole('tab', { name: 'Inicio' })).toBeVisible();

  await davidPage.goto('/movimientos');
  await expect(davidPage.getByText('Regalo sorpresa')).toBeVisible();

  await parejaPage.goto('/movimientos');
  await expect(parejaPage.getByText('Starbucks Reforma')).toBeVisible();
  await expect(parejaPage.getByText('Regalo sorpresa')).toHaveCount(0);
});

test('ingresos, meta con anticipo y su tabulador quincenal', async () => {
  await davidPage.goto('/ingresos');
  await davidPage.getByLabel('Nombre').fill('Sueldo');
  await davidPage.getByLabel('Monto', { exact: true }).fill('29000');
  await expect(davidPage.getByText(/Te llegarán .*14,500.* por quincena/)).toBeVisible();
  await davidPage.getByRole('button', { name: 'Agregar ingreso' }).click();
  await expect(davidPage.getByText('Sueldo', { exact: true })).toBeVisible();

  await davidPage.goto('/');
  await expect(davidPage.getByText('Disponible este periodo')).toBeVisible();

  await davidPage.goto('/metas/nueva');
  await davidPage.getByLabel('Nombre', { exact: true }).fill('Playa en familia');
  await davidPage.getByLabel('Monto total').fill('32000');
  await davidPage.getByLabel('Ya tienen ahorrado').fill('6000');
  await davidPage.getByLabel('Fecha', { exact: true }).fill('2027-08-14');
  await davidPage.getByLabel('Concepto').fill('Anticipo hotel');
  await davidPage.getByLabel('Monto del anticipo').fill('8000');
  await davidPage.getByLabel('Fecha del anticipo').fill('2027-03-15');
  await davidPage.getByRole('button', { name: 'Crear meta' }).click();

  await expect(davidPage.getByText('Aparten cada día de pago')).toBeVisible();
  await expect(davidPage.getByText(/días de pago hasta la fecha/)).toBeVisible();
  await expect(davidPage.getByText('↳ Anticipo hotel')).toBeVisible();

  await parejaPage.goto('/metas');
  await expect(parejaPage.getByText('Playa en familia')).toBeVisible();
});
