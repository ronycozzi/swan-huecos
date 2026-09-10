import { expect, test } from '@playwright/test';

const ENGLISH_TITLE = 'Swan Estética | Treatments, Pilates and beauty';
const adminCredentials =
  process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD
    ? { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD }
    : process.env.PLAYWRIGHT_BASE_URL
      ? null
      : { email: 'admin@swanestetica.dev', password: 'swan-admin-dev-2026' };

function getAdminCredentials() {
  if (!adminCredentials) {
    throw new Error('Admin credentials were not configured for this external environment.');
  }
  return adminCredentials;
}

function uniqueTestIp(offset: number) {
  const suffix = (Date.now() + offset) % 65_536;
  return `198.18.${Math.floor(suffix / 256)}.${suffix % 256}`;
}

test('the English landing has localized metadata, document language and public chrome', async ({
  page,
}) => {
  const response = await page.goto('/en');

  expect(response?.status()).toBe(200);
  expect(response?.headers()['content-language']).toBe('en');
  await expect(page).toHaveTitle(ENGLISH_TITLE);
  // The root layout starts as Spanish so it can remain statically rendered;
  // the English route must still update the document once React hydrates.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'One space. Many ways to care for yourself.',
  );

  const footer = page.locator('footer');
  await expect(footer.getByText('Navigation', { exact: true })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
    'href',
    '/en/privacidad',
  );
  await expect(
    footer.getByRole('button', { name: 'Change language to Spanish' }),
  ).toBeVisible();

  // These are fixed pieces of public UI, not owner-managed catalogue data.
  // Checking them catches the common regression where only the hero changes
  // language while navigation and the footer remain Spanish.
  for (const spanishLabel of [
    'Servicios',
    'Nosotros',
    'Navegación',
    'Dirección',
    'Horarios',
    'Política de privacidad',
  ]) {
    await expect(page.getByText(spanishLabel, { exact: true })).toHaveCount(0);
  }
});

test('the footer switch stores the preference and opens the matching public route', async ({
  page,
}) => {
  await page.goto('/');

  const spanishFooter = page.locator('footer');
  await expect(
    spanishFooter.getByRole('button', { name: 'Cambiar idioma a inglés' }),
  ).toBeVisible();

  await Promise.all([
    page.waitForURL(/\/en$/),
    spanishFooter.getByRole('button', { name: 'Cambiar idioma a inglés' }).click(),
  ]);

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'One space. Many ways to care for yourself.',
  );
  expect(await page.context().cookies()).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: 'swan_locale', value: 'en', path: '/' })]),
  );

  // Utility pages have a different equivalent path. This proves the footer
  // does not always send a visitor back to the home page when switching.
  await page.goto('/en/privacidad');
  const englishPrivacyFooter = page.locator('footer');
  await Promise.all([
    page.waitForURL(/\/privacidad$/),
    englishPrivacyFooter
      .getByRole('button', { name: 'Change language to Spanish' })
      .click(),
  ]);

  await expect(page.getByRole('heading', { level: 1, name: 'Política de privacidad' })).toBeVisible();
  expect(await page.context().cookies()).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: 'swan_locale', value: 'es', path: '/' })]),
  );
});

test('the admin honours the English preference from login through dashboard and calendar', async (
  { page, isMobile },
  testInfo,
) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(isMobile, 'The authenticated admin flow is covered once on desktop.');

  const baseURL = testInfo.project.use.baseURL;
  if (typeof baseURL !== 'string') throw new Error('Playwright baseURL must be configured.');

  await page.context().addCookies([
    {
      name: 'swan_locale',
      value: 'en',
      url: baseURL,
    },
  ]);
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(120) });

  const loginResponse = await page.goto('/admin/login');
  expect(loginResponse?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Your whole business, in order.' }),
  ).toBeVisible();
  await expect(page.getByText('Private access', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Change language to Spanish' }),
  ).toBeVisible();

  const credentials = getAdminCredentials();
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('Operations center', { exact: true })).toBeVisible();
  await expect(page.getByText('Appointments in the next 7 days', { exact: true })).toBeVisible();

  const sidebar = page.locator('aside');
  await expect(sidebar.getByRole('link', { name: 'Bookings' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Calendar' })).toBeVisible();
  await expect(sidebar.getByText('Active session', { exact: true })).toBeVisible();
  await expect(
    sidebar.getByRole('button', { name: 'Change language to Spanish' }),
  ).toBeVisible();

  // The card has an English status in either deterministic empty-state or
  // populated-state form; the test does not assume which fixtures a client
  // has in their local database.
  await expect(
    page.getByText(
      /^(There are no ongoing or upcoming appointments|Ongoing|Next appointment)$/,
    ),
  ).toBeVisible();

  // A fixed month avoids relying on today's date while proving the server
  // formatter receives the same locale preference as client-side panel UI.
  await page.goto('/admin/calendario?view=month&date=2026-08-15');
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(page.getByText('August 2026', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
});
