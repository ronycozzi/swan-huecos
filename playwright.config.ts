import { defineConfig, devices } from '@playwright/test';

const configuredPort = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const localPort =
  Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort <= 65_535
    ? configuredPort
    : 3100;
const localBaseUrl = `http://127.0.0.1:${localPort}`;

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI
    ? [['line'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    // Keep the test server configurable. A different project can already be
    // using 3100 on a shared workstation; reusing it would test the wrong
    // application while still producing plausible-looking failures.
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? localBaseUrl,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    // Para usar el Chrome ya instalado en vez de bajar el de Playwright.
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_PATH },
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 5'] },
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  webServer: process.env.PLAYWRIGHT_SKIP_WEBSERVER
    ? undefined
    : {
        command: `npm run dev -- --hostname 127.0.0.1 --port ${localPort}`,
        url: localBaseUrl,
        // El origen del servidor y el que Auth.js usa para volver después del
        // login tienen que ser el MISMO texto, no sólo la misma máquina. Con
        // AUTH_URL en `localhost` y el navegador en `127.0.0.1`, la cookie de
        // sesión se guarda para un host y el redirect lleva al otro: la sesión
        // no viaja y toda prueba que entre al panel rebota al login. Se ata
        // acá para que no puedan volver a separarse.
        env: {
          AUTH_URL: localBaseUrl,
          NEXT_PUBLIC_SITE_URL: localBaseUrl,
          ALLOW_LOCALHOST_SITE_URL: 'true',
        },
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
