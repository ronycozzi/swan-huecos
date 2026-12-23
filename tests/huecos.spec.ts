import { execFileSync } from 'node:child_process';

import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * El recorrido principal de Huecos en un navegador de verdad.
 *
 * Trabaja sobre la agenda inventada de `prisma/seed-huecos.ts`, que se vuelve a
 * cargar antes de cada prueba, así que nunca corre contra un sitio publicado.
 */
test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'Carga datos inventados: sólo en local.');
test.skip(({ isMobile }) => isMobile, 'Comparte los datos con la corrida de escritorio.');
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed-huecos.ts']);
  await page.goto('/admin/login');
  await page.getByLabel(/email/i).fill('admin@swanestetica.dev');
  await page.getByLabel(/contraseña/i).fill('swan-admin-dev-2026');
  await expect(async () => {
    await page.getByLabel(/contraseña/i).press('Enter');
    await expect(page).toHaveURL(/\/admin$/, { timeout: 5_000 });
  }).toPass();
});

/** Llega con Tab, como quien no usa mouse, y comprueba que el foco se vea. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 200; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      const outline = await target.evaluate((element) => getComputedStyle(element).outlineStyle);
      expect(outline).not.toBe('none');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error('No se llega con el teclado.');
}

const figure = (page: Page, label: string) =>
  page.getByRole('main').locator('dl > div').filter({ hasText: label }).locator('dd');

test('sólo con teclado: anotar, cancelar, dar el lugar y encontrar el turno', async ({ page }) => {
  // 1. Anotar a alguien que quiere uñas.
  await page.goto('/admin/huecos');
  await expect(figure(page, 'huecos por cubrir')).toHaveText('8');
  await tabTo(page, page.getByRole('button', { name: 'Sumar a la espera' }));
  await page.keyboard.press('Enter');
  const form = page.getByRole('dialog', { name: 'Sumar a la espera' });
  await tabTo(page, form.getByLabel('Nombre'));
  await page.keyboard.type('Teresa');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Molina');
  await page.keyboard.press('Tab');
  await page.keyboard.type('351 555 0199');
  await page.keyboard.press('Tab');
  await page.keyboard.press('u'); // el desplegable salta a Uñas
  await tabTo(page, form.getByRole('button', { name: 'Sumar' }));
  await page.keyboard.press('Enter');
  await expect(figure(page, 'personas en espera')).toHaveText('11');

  // 2. Cancelar un turno desde Reservas.
  await page.goto('/admin/reservas?q=Milagros');
  await tabTo(page, page.getByRole('button', { name: 'Cancelar' }));
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await tabTo(page, dialog.getByRole('button', { name: 'Sí, cancelar' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem').getByText('Cancelado (staff)')).toBeVisible();

  // 3. El lugar apareció en Huecos. Dárselo a Teresa.
  await page.goto('/admin/huecos');
  await expect(figure(page, 'huecos por cubrir')).toHaveText('9');
  const row = page.getByRole('listitem').filter({ hasText: '09:30' }).first();
  const toggle = row.getByRole('button', { name: /pueden? venir/ });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') {
    await tabTo(page, toggle);
    await page.keyboard.press('Enter');
  }
  await tabTo(page, row.getByRole('button', { name: 'Dar el turno a Teresa Molina' }));
  await page.keyboard.press('Enter');
  await expect(row.getByText('Recuperado')).toBeVisible();
  await expect(row.getByText('El turno es de Teresa Molina.')).toBeFocused();
  await expect(figure(page, 'huecos por cubrir')).toHaveText('8');
  await expect(figure(page, 'recuperados este mes')).toHaveText('1');

  await expect(row.getByRole('link', { name: 'Avisarle por WhatsApp' })).toBeVisible();

  // 4. Encontrarlo en Reservas, ya confirmado.
  await page.goto('/admin/reservas?q=Teresa&estado=confirmed');
  await expect(page.getByRole('heading', { name: 'Uñas' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Teresa Molina')).toBeVisible();
});

test('si el servidor falla, todo vuelve a como estaba y se avisa', async ({ page }) => {
  await page.goto('/admin/huecos?fallar=1');
  await expect(figure(page, 'huecos por cubrir')).toHaveText('8');

  // Se demora la respuesta para poder ver el cambio adelantado.
  await page.route('**/asignar', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Dar el turno a Sofía Maldonado' }).click();
  await expect(figure(page, 'huecos por cubrir')).toHaveText('7', { timeout: 1_000 });
  await expect(page.getByText('Recuperado', { exact: true })).toBeVisible();

  await expect(page.getByText(/No se le dio el turno a Sofía Maldonado/)).toBeVisible();
  await expect(figure(page, 'huecos por cubrir')).toHaveText('8');
  await expect(page.getByText('Recuperado', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dar el turno a Sofía Maldonado' })).toBeVisible();
});

test('los filtros y la página quedan en el link, y atrás los deshace', async ({ page }) => {
  await page.goto('/admin/huecos');
  const pages = page.getByRole('navigation', { name: 'Páginas de huecos' });
  await pages.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(pages.getByText('Página 2 de 2')).toBeVisible();

  await page.getByLabel('Servicio').selectOption({ label: 'Uñas' });
  await expect(page).toHaveURL(/servicio=/);
  await expect(page).not.toHaveURL(/pagina=/);
  const gaps = page.getByRole('region', { name: 'Huecos por cubrir' });
  await expect(gaps.getByRole('heading', { level: 3 })).toHaveText(['Uñas', 'Uñas']);

  // El mismo link, abierto de cero, muestra lo mismo.
  await page.reload();
  await expect(gaps.getByRole('heading', { level: 3 })).toHaveText(['Uñas', 'Uñas']);
  await expect(page.getByLabel('Servicio').locator('option:checked')).toHaveText('Uñas');

  await page.goBack();
  await expect(pages.getByText('Página 2 de 2')).toBeVisible();
  await expect(page.getByLabel('Servicio').locator('option:checked')).toHaveText('Todos');
});

test('cuando no hay resultados o falla la carga, la pantalla lo dice', async ({ page }) => {
  await page.goto('/admin/huecos?buscar=nadie');
  await expect(page.getByText('Nadie en espera se llama “nadie”')).toBeVisible();

  await page.route('**/api/admin/huecos?*', (route) => route.abort());
  await page.getByLabel('Profesional').selectOption({ index: 1 });
  const gaps = page.getByRole('region', { name: 'Huecos por cubrir' });
  await expect(gaps.getByText('No hay conexión con el servidor.')).toBeVisible();

  await page.unroute('**/api/admin/huecos?*');
  await gaps.getByRole('button', { name: 'Reintentar' }).click();
  await expect(gaps.getByRole('heading', { level: 3 }).first()).toBeVisible();
});
