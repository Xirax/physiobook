import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

const ROOT_ENV_FILE = '../.env';

if (process.env['E2E_BASE_URL'] === undefined && existsSync(ROOT_ENV_FILE)) {
  process.loadEnvFile(ROOT_ENV_FILE);
}

function baseURL(): string {
  const explicit = process.env['E2E_BASE_URL'];
  if (explicit !== undefined && explicit !== '') return explicit;

  const port = process.env['FRONTEND_PORT'];
  if (port === undefined || port === '') {
    throw new Error('Set E2E_BASE_URL, or FRONTEND_PORT in the root .env, to reach the frontend.');
  }

  return `http://localhost:${port}`;
}

const ci = process.env['CI'] !== undefined;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: ci,
  retries: 0,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: baseURL(),
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
