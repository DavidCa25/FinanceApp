import { expect, test } from '@playwright/test';

/** Pantallas de estado: enlaces rotos y errores al volver de Google, sin dejar al usuario atorado. */

test('un enlace que no existe muestra la pantalla 404 con salida', async ({ page }) => {
  await page.goto('/esta-pantalla-no-existe');
  await expect(page.getByRole('heading', { name: 'Esta pantalla no existe' })).toBeVisible();
  await page.getByRole('button', { name: 'Ir al inicio' }).click();
  await expect(page.getByRole('button', { name: 'Entrar con Google' })).toBeVisible();
});

test('si Google regresa con error, el login lo explica y limpia la dirección', async ({ page }) => {
  await page.goto('/login?error=access_denied&error_description=The+user+denied');
  await expect(page.getByText(/Cancelaste el inicio de sesión con Google/)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
