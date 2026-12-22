import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a running Krikbuzz: `mvn spring-boot:run` (or any server of the build) with MongoDB
 * and Redis beside it. E2E_BASE_URL points at it; E2E_CHROMIUM names a browser when Playwright cannot install one.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
    ...(process.env.E2E_CHROMIUM
      ? {
          launchOptions: {
            executablePath: process.env.E2E_CHROMIUM,
            chromiumSandbox: false,
            env: {
              PATH: process.env.PATH,
              HOME: '/tmp',
              ...(process.env.E2E_CHROMIUM_LIB ? { LD_LIBRARY_PATH: process.env.E2E_CHROMIUM_LIB } : {}),
              ...(process.env.E2E_FONTCONFIG_PATH
                ? { FONTCONFIG_PATH: process.env.E2E_FONTCONFIG_PATH, FONTCONFIG_FILE: `${process.env.E2E_FONTCONFIG_PATH}/fonts.conf` }
                : {}),
            },
          },
        }
      : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
