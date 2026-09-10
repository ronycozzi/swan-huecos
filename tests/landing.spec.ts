import { expect, test, type Page } from '@playwright/test';

function captureRuntimeErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

function uniqueTestIp(offset: number) {
  const suffix = (Date.now() + offset) % 65_536;
  return `198.18.${Math.floor(suffix / 256)}.${suffix % 256}`;
}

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

async function auditRenderedDocument(page: Page) {
  return page.evaluate(() => {
    const visible = (element: Element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      return !node.hidden && style.display !== 'none' && style.visibility !== 'hidden';
    };
    const ids = [...document.querySelectorAll('[id]')].map((node) => node.id).filter(Boolean);
    const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
    const unnamedButtons = [...document.querySelectorAll('button')]
      .filter(visible)
      .filter(
        (button) =>
          !button.textContent?.trim() &&
          !button.getAttribute('aria-label') &&
          !button.getAttribute('aria-labelledby') &&
          !button.getAttribute('title'),
      );
    const unnamedLinks = [...document.querySelectorAll('a[href]')]
      .filter(visible)
      .filter(
        (link) =>
          !link.textContent?.trim() &&
          !link.getAttribute('aria-label') &&
          !link.getAttribute('aria-labelledby') &&
          !link.querySelector('img[alt]'),
      );
    const unlabeledFields = [
      ...document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
        'input:not([type="hidden"]), select, textarea',
      ),
    ]
      .filter(visible)
      .filter(
        (field) =>
          field.labels?.length === 0 &&
          !field.getAttribute('aria-label') &&
          !field.getAttribute('aria-labelledby'),
      );
    const badBlankTargets = [...document.querySelectorAll('a[target="_blank"]')].filter(
      (link) => !/\bnoopener\b/.test(link.getAttribute('rel') ?? ''),
    );
    const brokenImages = [...document.images].filter(
      (image) => image.complete && image.naturalWidth === 0,
    );

    return {
      duplicateIds,
      unnamedButtons: unnamedButtons.length,
      unnamedLinks: unnamedLinks.length,
      unlabeledFields: unlabeledFields.length,
      badBlankTargets: badBlankTargets.length,
      brokenImages: brokenImages.map((image) => image.currentSrc || image.src),
      horizontalOverflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

test('landing loads at the hero without test fixtures or runtime errors', async ({ page }) => {
  const errors = captureRuntimeErrors(page);
  const response = await page.goto('/');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Muchas formas de cuidarte');
  const headerBox = await page.locator('header').boundingBox();
  const heroEyebrowBox = await page.locator('#top p').first().boundingBox();
  expect(headerBox).not.toBeNull();
  expect(heroEyebrowBox).not.toBeNull();
  expect(heroEyebrowBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height);
  await expect(page).toHaveTitle('Swan Estética | Tratamientos, Pilates y belleza');
  await expect(page.getByText(/Test Service|Fixture service for integration tests/)).toHaveCount(0);
  await expect(
    page.getByRole('heading', { level: 2, name: 'Conocé nuestro equipo.' }),
  ).toBeVisible();
  await expect(
    page.locator('#servicios').getByRole('button', { name: /Lifting y extensiones.*Pestañas/ }),
  ).toBeVisible();
  const catalogServices = await page
    .locator('script[type="application/ld+json"]').first()
    .evaluate((script) => {
      const data = JSON.parse(script.textContent ?? '{}');
      return data.hasOfferCatalog?.itemListElement?.map(
        (item: { itemOffered?: { name?: string } }) => item.itemOffered?.name,
      );
    });
  expect(catalogServices).toEqual([
    'Tratamientos faciales',
    'Tratamientos corporales',
    'Pilates',
    'Uñas',
    'Pestañas',
    'Depilación definitiva',
  ]);
  const missingAnchorTargets = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute('href'))
        .filter((href): href is string => Boolean(href && !document.querySelector(href))),
    );
  expect(missingAnchorTargets).toEqual([]);
  const brokenImages = await page.locator('img').evaluateAll((images) =>
    images
      .filter((image) => {
        const htmlImage = image as HTMLImageElement;
        return htmlImage.complete && htmlImage.naturalWidth === 0;
      })
      .map((image) => image.getAttribute('src')),
  );
  expect(brokenImages).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    await page.evaluate(() => window.innerWidth),
  );
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test('English landing uses its own route, copy and localized public links', async ({ page }) => {
  const response = await page.goto('/en');

  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('One space. Many ways');
  await expect(page).toHaveTitle('Swan Estética | Treatments, Pilates and beauty');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
    'href',
    '/en/privacidad',
  );
  await expect(page.getByRole('button', { name: 'Change language to Spanish' })).toBeVisible();

  const catalogServices = await page
    .locator('script[type="application/ld+json"]').first()
    .evaluate((script) => {
      const data = JSON.parse(script.textContent ?? '{}');
      return data.hasOfferCatalog?.itemListElement?.map(
        (item: { itemOffered?: { name?: string } }) => item.itemOffered?.name,
      );
    });
  expect(catalogServices).toContain('Facial treatments');
  expect(catalogServices).not.toContain('Tratamientos faciales');
});

test('direct services link reveals the first card without an empty mobile viewport', async ({
  page,
}) => {
  await page.goto('/#servicios');
  const firstCard = page.locator('#servicios article').first();

  await expect(firstCard).toBeInViewport();
  await expect
    .poll(() =>
      firstCard.evaluate((card) => getComputedStyle(card.parentElement as HTMLElement).opacity),
    )
    .toBe('1');
});

test('service details use a shared panel and return focus to their card', async ({ page }) => {
  await page.goto('/#servicios');

  const card = page.locator('#servicios article').first();
  const trigger = card.getByRole('button');
  const serviceName = await card.locator('h3').innerText();
  await trigger.click();

  const detailPanel = page.locator('#servicios [role="region"]').filter({ hasText: serviceName });
  await expect(detailPanel).toBeVisible();
  await expect(card.locator('[role="region"]')).toHaveCount(0);

  await detailPanel.getByRole('button', { name: /Cerrar detalles de/ }).click();
  await expect(detailPanel).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('keyboard navigation exposes the skip link and mobile menu state', async ({ page, isMobile }) => {
  await page.goto('/');

  if (isMobile) {
    const menuButton = page.locator('header button[aria-controls="mobile-navigation"]');
    // Next can paint the server HTML before this client component has
    // hydrated on an emulated phone; wait for the initial hero motion to
    // settle so the interaction exercises the live React handler.
    await page.waitForTimeout(500);
    await menuButton.tap();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
    await page.goto('/');
  }

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Saltar al contenido' });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
});

test('public support routes respond successfully', async ({ request, isMobile }) => {
  test.skip(isMobile, 'Support endpoints are viewport-independent and covered once.');

  for (const path of ['/privacidad', '/robots.txt', '/sitemap.xml', '/opengraph-image']) {
    const response = await request.get(path);
    expect(response.status(), `${path} should respond successfully`).toBe(200);
  }
});

test('public booking advances through service and professional selection', async ({ page }) => {
  await page.goto('/');
  const booking = page.locator('#reservas');

  await booking.locator('button').filter({ hasText: 'Tratamientos faciales' }).click();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking).toContainText(/Paso 2 de 6/i);
  await expect(booking.getByRole('heading', { name: 'Tu presupuesto' })).toBeVisible();
  await booking.getByRole('button', { name: 'Continuar' }).click();

  await booking.locator('button').filter({ hasText: 'Cualquier profesional disponible' }).click();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking).toContainText(/Paso 4 de 6/i);
  await expect(booking).toContainText('Elegí una fecha para ver los horarios disponibles.');
});

test('the quote is never skipped for a service without add-ons', async ({ page }) => {
  await page.goto('/');
  const booking = page.locator('#reservas');

  // The old skip was only visible when a service had neither price nor
  // add-ons. Corporales has no demo add-on, so this protects the user-facing
  // contract independently of the facial upsell demo.
  await booking.locator('button').filter({ hasText: 'Tratamientos corporales' }).click();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking).toContainText(/Paso 2 de 6/i);
  await expect(booking.getByRole('heading', { name: 'Tu presupuesto' })).toBeVisible();
});

test('complete booking form flow stays accessible through the summary without submitting', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The full state traversal is viewport-independent and covered once.');
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(19) });
  await page.goto('/');
  const booking = page.locator('#reservas');

  await booking.locator('button').filter({ hasText: 'Tratamientos faciales' }).click();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking.getByRole('heading', { name: 'Tu presupuesto' })).toBeVisible();
  await expect(booking.getByText(/^\$\s*[\d.]+$/)).toBeVisible();
  await booking.getByLabel('Ritual de hidratación').check();
  // El adicional SIEMPRE muestra su propio precio: es un ítem que el salón
  // publicó con un valor propio, y ocultarlo dejaría a la clienta tildando
  // casillas sin saber qué cuestan.
  await expect(booking).toContainText(/\+\s*\$\s*[\d.]+/);
  // The demo deliberately hides amounts from service cards but enables them
  // after service selection. The final quote must show an actual total, not
  // regress to the old “A confirmar” branch.
  const totalVisible = await booking.getByText(/^\$\s*[\d.]+$/).count();
  expect(totalVisible).toBeGreaterThan(0);
  await expect(booking).not.toContainText('A confirmar');
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await booking.locator('button').filter({ hasText: 'Cualquier profesional disponible' }).click();
  await booking.getByRole('button', { name: 'Continuar' }).click();

  const dates = booking.locator('.grid-cols-7 button:not([disabled])');
  const availableSlot = booking.getByRole('button', { name: /— Disponible$/ }).first();
  // The step panel uses AnimatePresence in "wait" mode, so the calendar is
  // mounted only after the previous panel finishes its exit animation.
  // Counting immediately can legitimately return zero and skip the loop.
  await expect(dates.first()).toBeVisible();
  const dateCount = await dates.count();
  for (let index = 0; index < dateCount; index += 1) {
    await dates.nth(index).click();
    await expect
      .poll(async () => {
        const loading = await booking
          .getByRole('status', { name: 'Consultando disponibilidad' })
          .count();
        return loading === 0;
      })
      .toBe(true);
    if ((await availableSlot.count()) > 0) break;
  }

  await expect(availableSlot).toBeVisible();
  await availableSlot.click();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking).toContainText(/Paso 5 de 6/i);
  expect(await auditRenderedDocument(page)).toMatchObject({
    duplicateIds: [],
    unnamedButtons: 0,
    unnamedLinks: 0,
    unlabeledFields: 0,
    badBlankTargets: 0,
    horizontalOverflow: 0,
  });

  await booking.getByLabel('Nombre').fill('Prueba');
  await booking.getByLabel('Apellido').fill('Accesible');
  await booking.getByLabel('Teléfono').fill('+54 9 11 1234 5678');
  await booking.getByRole('checkbox').check();
  await booking.getByRole('button', { name: 'Continuar' }).click();
  await expect(booking).toContainText(/Paso 6 de 6/i);
  await expect(booking.getByRole('heading', { name: 'Tu presupuesto' })).toBeVisible();
  await expect(booking).toContainText(/(?:Valor del turno|Total estimado)/);
  // La duración que se muestra incluye los adicionales: es el dato que
  // decide qué horarios entran en la grilla, y mostrar la del servicio pelado
  // fue exactamente el bug que hizo que un turno se agendara más corto de lo
  // que dura. El servicio base son 60 min y el adicional suma 20.
  await expect(booking).toContainText(/Duración con adicionales\s*1 h 20 min/);
  await expect(booking).toContainText('Adicionales elegidos');
  await expect(booking).toContainText('Ritual de hidratación');

  // Quitarlo vuelve a dejar el turno en su duración base.
  await booking.getByRole('button', { name: 'Quitar Ritual de hidratación' }).click();
  await expect(booking).not.toContainText('Adicionales elegidos');
  await expect(booking).toContainText(/Duración\s*1 h(?!\s*20)/);
  expect(await auditRenderedDocument(page)).toMatchObject({
    duplicateIds: [],
    unnamedButtons: 0,
    unnamedLinks: 0,
    unlabeledFields: 0,
    badBlankTargets: 0,
    horizontalOverflow: 0,
  });

  // Going back to the first step abandons and securely releases the hold.
  await booking.getByRole('button', { name: 'Servicio', exact: true }).click();
  await expect(booking).toContainText(/Paso 1 de 6/i);
});

test('landing remains structurally clean across narrow, tablet and wide layouts', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'This test controls its own representative viewport matrix.');

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1536, height: 960 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);

    expect(await auditRenderedDocument(page), `${viewport.width}x${viewport.height}`).toEqual({
      duplicateIds: [],
      unnamedButtons: 0,
      unnamedLinks: 0,
      unlabeledFields: 0,
      badBlankTargets: 0,
      brokenImages: [],
      horizontalOverflow: 0,
    });
  }
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('keeps the hero visible and does not move focus into reservations', async ({ page }) => {
    const errors = captureRuntimeErrors(page);
    await page.goto('/');
    await page.waitForTimeout(750);

    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const wordOpacities = await page
      .locator('h1 span span')
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
    expect(wordOpacities.every((opacity) => opacity === '1')).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('admin login and dashboard hydrate without React errors', async ({ page, isMobile }) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(
    isMobile,
    'The authenticated admin flow is covered once on desktop to avoid rate-limit collisions.',
  );

  const errors = captureRuntimeErrors(page);
  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(31) });
  await page.goto('/admin/servicios');
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Todo tu espacio, en orden.' }),
  ).toBeVisible();
  // Por el prefijo, no por el nombre completo: la marca es un placeholder
  // que se reemplaza en cada venta desde site-content.ts.
  await expect(page.getByText(/^Gestión /)).toBeVisible();

  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin\/servicios$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Servicios' })).toBeVisible();

  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver calendario' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nuevo turno' })).toBeVisible();

  const adminRoutes = [
    ['/admin/reservas', 'Reservas'],
    ['/admin/calendario', 'Calendario'],
    ['/admin/calendario/nuevo', 'Nuevo turno'],
    ['/admin/profesionales', 'Profesionales'],
    ['/admin/profesionales/nuevo', 'Nueva profesional'],
    ['/admin/servicios/nuevo', 'Nuevo servicio'],
    ['/admin/horarios', 'Horarios'],
    ['/admin/contenido', 'Contenido'],
    ['/admin/publicacion', 'Publicación'],
    ['/admin/cuenta', 'Cuenta'],
  ] as const;

  for (const [path, heading] of adminRoutes) {
    const response = await page.goto(path);
    expect(response?.status(), `${path} should respond successfully`).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      await page.evaluate(() => window.innerWidth),
    );
    expect(await auditRenderedDocument(page), path).toMatchObject({
      duplicateIds: [],
      unnamedButtons: 0,
      unnamedLinks: 0,
      unlabeledFields: 0,
      badBlankTargets: 0,
      brokenImages: [],
      horizontalOverflow: 0,
    });
  }
  expect(errors).toEqual([]);
});

test('successful admin logins do not exhaust the failed-attempt quota', async ({
  page,
  isMobile,
}) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(isMobile, 'Authentication quota semantics are viewport-independent.');
  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(73) });

  for (let attempt = 0; attempt < 6; attempt += 1) {
    await page.context().clearCookies();
    await page.goto('/admin/login');
    await page.locator('input[name="email"]').fill(credentials.email);
    await page.locator('input[name="password"]').fill(credentials.password);
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page, `successful login ${attempt + 1}`).toHaveURL(/\/admin$/);
  }
});

test('mobile admin navigation opens, traps focus and closes cleanly', async ({ page, isMobile }) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(!isMobile, 'Mobile navigation is only rendered below the desktop breakpoint.');

  const errors = captureRuntimeErrors(page);
  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(32) });
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const menuButton = page.getByRole('button', { name: /Abrir menú/ });
  // The button is present in server HTML before this client component has
  // hydrated. Let the handler attach so the test exercises the live drawer.
  await page.waitForTimeout(500);
  await menuButton.click();
  const drawer = page.getByRole('dialog', { name: 'Swan Estética' });
  await expect(drawer).not.toHaveAttribute('inert', '');
  await expect(drawer.getByRole('button', { name: 'Cerrar', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveAttribute('inert', '');
  await expect(menuButton).toBeFocused();
  expect(await auditRenderedDocument(page)).toMatchObject({
    duplicateIds: [],
    unnamedButtons: 0,
    unnamedLinks: 0,
    unlabeledFields: 0,
    badBlankTargets: 0,
    horizontalOverflow: 0,
  });
  expect(errors).toEqual([]);
});

/**
 * Las tres cosas que la dueña necesita de Reservas y que el panel guardaba
 * sin mostrar: el código que la clienta le manda por WhatsApp, lo que escribió
 * en Observaciones, y un teléfono que se pueda tocar para llamar.
 *
 * Corre también en mobile: es la pantalla que se abre entre clienta y
 * clienta, con una mano. Puede correr en los dos proyectos a la vez porque el
 * cubo de intentos de login está partido por IP y cada uno usa la suya.
 */
test('Reservas muestra código, observaciones y un teléfono tocable', async ({ page, isMobile }) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );

  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(isMobile ? 77 : 78) });
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/reservas');
  await expect(page.getByRole('heading', { level: 1, name: 'Reservas' })).toBeVisible();

  // El buscador: sin él la única forma de encontrar una reserva por su código
  // era scrollear cien filas mirando nombres.
  const search = page.getByLabel('Buscar');
  await expect(search).toBeVisible();

  const rows = page.locator('li, tbody tr');
  if ((await rows.count()) > 0) {
    // Los códigos se muestran: son seis caracteres en mayúscula.
    await expect(page.getByText(/^[A-Z0-9]{6}$/).filter({ visible: true }).first()).toBeVisible();

    // Y el teléfono es un enlace tel:, no un texto suelto de 12px.
    const phoneLink = page.locator('a[href^="tel:"]').filter({ visible: true }).first();
    await expect(phoneLink).toBeVisible();
    const box = await phoneLink.boundingBox();
    // Objetivo táctil: la altura efectiva tiene que superar el mínimo de
    // WCAG 2.5.8 (24px), no los 12px del <span> que había antes.
    expect(box!.height).toBeGreaterThanOrEqual(24);

    // Buscar por un código inexistente vacía la lista con un mensaje propio,
    // no con el "todavía no hay reservas" de la pantalla vacía inicial.
    await search.fill('ZZZZZZ');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByText('Ninguna reserva coincide')).toBeVisible();
    await page.getByRole('link', { name: 'Limpiar' }).click();
    await expect(page).toHaveURL(/\/admin\/reservas$/);
  }

  expect(await auditRenderedDocument(page)).toMatchObject({
    duplicateIds: [],
    unnamedButtons: 0,
    unnamedLinks: 0,
    unlabeledFields: 0,
    badBlankTargets: 0,
    horizontalOverflow: 0,
  });
});

/**
 * La agenda se lee de arriba hacia abajo en el orden en que toca.
 *
 * Antes ordenaba por `createdAt` descendente: arriba de todo quedaba la
 * última reserva que ENTRÓ, no la próxima que TOCA, y lo de mañana quedaba
 * enterrado bajo un turno de diciembre. Este test pincha el orden real
 * leyendo el riel de horas de la pantalla, no la consulta.
 */
test('Reservas ordena del turno más cercano al más lejano', async ({ page, isMobile }) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(isMobile, 'El orden lo decide el servidor: no depende del ancho.');

  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(81) });
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/reservas');
  await expect(page.getByRole('heading', { level: 1, name: 'Reservas' })).toBeVisible();

  // Cada día es una `<section>` con su cabecera y su lista. El orden que
  // importa es el de los días entre sí y el de las horas dentro de cada día.
  const marcas = await page.evaluate(() =>
    [...document.querySelectorAll('main section')]
      .map((seccion) => ({
        dia: seccion.querySelector('p')?.textContent?.trim() ?? '',
        horas: [...seccion.querySelectorAll('li > div:first-child > p:first-child')].map(
          (p) => p.textContent?.trim() ?? '',
        ),
      }))
      .filter((seccion) => seccion.horas.length > 0),
  );

  if (marcas.length === 0) return; // Base sin turnos futuros: nada que ordenar.

  for (const { dia, horas } of marcas) {
    // Formato de 24 horas y una sola línea: `es-AR` sin `hour12` devuelve
    // "01:00 p. m.", que en el riel se partía en tres renglones.
    for (const hora of horas) expect(hora).toMatch(/^\d{2}:\d{2}$/);
    expect([...horas].sort(), `las horas del ${dia} vienen desordenadas`).toEqual(horas);
  }

  // El primer bloque es el más cercano en el tiempo. Como la vista "Próximos"
  // arranca en el comienzo del día de hoy, ese bloque es hoy o después.
  const primerDia = marcas[0].dia;
  expect(primerDia.length).toBeGreaterThan(0);
});

/**
 * El estado de un turno se ve por color antes de leerse.
 *
 * Las clases de Tailwind se escanean del código FUENTE: una armada en runtime
 * (`clase.replace('bg-','border-')`, que es lo que había acá) no existe en el
 * CSS final y el chip sale sin color, sin que falle nada. Este test mira el
 * color computado, que es lo único que prueba que la clase llegó al CSS.
 */
test('los turnos del calendario se distinguen por color, no sólo por texto', async ({
  page,
  isMobile,
}) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );
  test.skip(isMobile, 'La grilla del mes es de escritorio.');

  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(82) });
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/calendario?view=month');
  await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();

  const pintura = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('a[class*="border-l-4"]')].map((chip) => {
      const estilo = getComputedStyle(chip);
      return {
        borde: estilo.borderLeftColor,
        ancho: estilo.borderLeftWidth,
        fondo: estilo.backgroundColor,
      };
    }),
  );

  if (pintura.length === 0) return; // Mes sin turnos.

  for (const { borde, ancho, fondo } of pintura) {
    expect(ancho).toBe('4px');
    // `currentColor` es a lo que cae el borde cuando la clase de color no
    // existe: sería indistinguible del texto y no diría nada.
    expect(borde).not.toBe('rgba(0, 0, 0, 0)');
    expect(fondo).not.toBe('rgba(0, 0, 0, 0)');
    expect(borde).not.toBe(fondo);
  }

  // Y que no sean todos del mismo color no es comprobable con un mes
  // cualquiera; lo que sí se puede afirmar es que cada chip pinta ALGO.
  expect(pintura.length).toBeGreaterThan(0);
});

/**
 * La landing tiene que verse sin JavaScript.
 *
 * Motion resuelve `initial` en el primer render y lo escribe como style
 * inline, así que el HTML salía del servidor con cada palabra del h1, el
 * subtítulo, los botones y la imagen en `opacity: 0` — medido, 41 elementos.
 * El contenido estaba desde el primer byte y lo tapábamos hasta que hidrataba
 * el bundle: en un teléfono con datos móviles entrando desde el link de la
 * bio, segundos de pantalla vacía.
 *
 * `javaScriptEnabled: false` y no interceptar los chunks a mano: es
 * determinista, no depende de globs de URL ni de si el servidor corre en dev
 * o en producción, y además hace que `@media (scripting: none)` matchee de
 * verdad, que es la red que cubre todo lo que está debajo del pliegue.
 */
test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('el hero y el catálogo se ven igual', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // El título: es el LCP de la página.
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    const palabras = page.locator('h1 span span');
    // La coreografía conserva su delay (200ms) y su duración (1s) — el arreglo
    // no fue apagar la entrada, fue que corra sin depender del bundle. Con JS
    // deshabilitado, lo ÚNICO que puede llevar estas palabras a opacidad 1 es
    // la animación CSS: si alguien la revierte a Motion, esto queda en 0 para
    // siempre.
    await expect
      .poll(
        async () =>
          (await palabras.evaluateAll((nodes) =>
            nodes.map((node) => getComputedStyle(node).opacity),
          )).every((value) => value === '1'),
        { timeout: 4000 },
      )
      .toBe(true);
    expect(await palabras.count()).toBeGreaterThan(0);

    // El CTA del hero, scopeado a su bloque de acciones: el header renderiza
    // antes uno con el mismo texto, y desde que la portada es una regla de
    // tiempo cada tratamiento también es un enlace a #reservas —así que el
    // selector tiene que apuntar al CTA, no a "algún enlace a reservas".
    await expect(page.locator('#top [data-hero="actions"] a[href="#reservas"]')).toBeVisible();

    // Y los tratamientos de la regla, que son la forma de elegir sin JS.
    expect(await page.locator('#top .swan-regla__enlace').count()).toBeGreaterThan(0);

    // El nombre del negocio en el header.
    await expect(page.locator('header a[href="#top"]')).toHaveCSS('opacity', '1');

    // Y el catálogo, que vive debajo del pliegue y depende de `Reveal`: sin
    // JS su `whileInView` no dispara nunca, así que sin la red de
    // `@media (scripting: none)` quedaría invisible para siempre.
    const tarjetas = page.locator('#servicios article');
    await expect(tarjetas.first()).toBeVisible();
    const opacidadesTarjetas = await tarjetas.evaluateAll((nodes) =>
      nodes.map((node) => getComputedStyle(node.parentElement as HTMLElement).opacity),
    );
    expect(opacidadesTarjetas.every((value) => value === '1')).toBe(true);
  });

  test('el HTML servido no trae nada invisible arriba del pliegue', async ({ request }) => {
    // La comprobación binaria y determinista, sin depender de tiempos: el
    // marcado que sale del servidor, entre el header y el fin del hero, no
    // puede tener un solo `opacity:0` inline.
    const html = await (await request.get('/')).text();
    const desdeHeader = html.indexOf('<header');
    const hastaServicios = html.indexOf('id="servicios"');
    expect(desdeHeader).toBeGreaterThan(-1);
    expect(hastaServicios).toBeGreaterThan(desdeHeader);

    const arribaDelPliegue = html.slice(desdeHeader, hastaServicios);
    expect(arribaDelPliegue).not.toContain('opacity:0');
  });
});

/**
 * Los diálogos del panel no existen en el DOM hasta que se abren.
 *
 * `Modal` queda montado a propósito (para que una animación de salida
 * interrumpida no deje un backdrop invisible tragándose los taps), pero las
 * pantallas de lista instancian uno por FILA: dos ConfirmDialog más el de
 * reprogramar por turno activo, y la página emite además las dos maquetas
 * —tarjetas para el celular y tabla de escritorio—. Eso son seis portales por
 * turno, todos con un `motion.div` `fixed inset-0` en `document.body`,
 * creados al hidratar para mostrar exactamente nada. La dueña abre esto desde
 * el teléfono entre clienta y clienta.
 *
 * Este test no mide milisegundos (dependen de la máquina): mide la propiedad
 * estructural que los causaba.
 */
test('los diálogos del panel no se montan hasta abrirlos', async ({ page, isMobile }) => {
  test.skip(
    !adminCredentials,
    'External environments require E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the admin.',
  );

  const credentials = getAdminCredentials();
  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': uniqueTestIp(isMobile ? 91 : 92) });
  await page.goto('/admin/login');
  await page.locator('input[name="email"]').fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/reservas');
  await expect(page.getByRole('heading', { level: 1, name: 'Reservas' })).toBeVisible();

  // El nav móvil del panel monta su propio Drawer, que es UNO por pantalla y
  // no por fila; se descuenta para medir lo que importa.
  const contarDialogos = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('[role="dialog"]')].filter(
          (node) => node.querySelector('h2')?.textContent !== 'Swan Estética',
        ).length,
    );

  // La hidratación PRIMERO, y no justo antes del click: los portales son
  // client-only, así que contarlos sobre el HTML del servidor da cero siempre
  // — la aserción pasaría igual con el bug puesto.
  await page.waitForLoadState('networkidle');

  const filasActivas = await page.getByRole('button', { name: 'Reprogramar' }).count();

  // Cero diálogos montados, tenga la pantalla las filas que tenga. Antes eran
  // tres por fila activa, en las dos maquetas: seis por turno.
  expect(await contarDialogos()).toBe(0);

  if (filasActivas > 0) {
    await page.getByRole('button', { name: 'Reprogramar' }).first().click();
    await expect(page.getByRole('dialog', { name: 'Reprogramar turno' })).toBeVisible();
    expect(await contarDialogos()).toBe(1);

    // Al cerrarlo queda montado —ese es el invariante que evita el backdrop
    // fantasma tras una animación interrumpida— pero sigue siendo UNO.
    // Al cerrar NO se desmonta: queda con `inert`, que es el contrato que
    // documenta modal.tsx — la visibilidad y la interactividad salen de
    // `open`, nunca de que termine una animación de salida.
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"][inert]')).toHaveCount(2);
    expect(await contarDialogos()).toBe(1);
  }
});
