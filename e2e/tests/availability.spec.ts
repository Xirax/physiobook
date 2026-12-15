import { seedE2e } from '@physiobook/db/seed-e2e';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

import { admin, logIn, newPatient, register } from './support/auth.js';
import { openWeek, slotButtons } from './support/booking.js';
import { databaseUrl } from './support/database.js';
import { datetimeLocal } from './support/practice-clock.js';

const NEW_TIMEZONE = 'Asia/Tokyo';

test.afterEach(async () => {
  await seedE2e(databaseUrl());
});

async function openAvailability(page: Page): Promise<Locator> {
  await logIn(page, admin);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/admin/availability');

  const preview = page.getByRole('region', { name: 'Bookable slots' });
  await expect(preview.locator('time').first()).toBeVisible();

  return preview;
}

async function withPatient(browser: Browser, run: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await register(page, newPatient());
    await run(page);
  } finally {
    await context.close();
  }
}

async function shownTimes(times: Locator) {
  return times.evaluateAll((elements) =>
    elements.map((element) => ({
      start: element.getAttribute('datetime') ?? '',
      label: element.textContent,
    })),
  );
}

async function expectOnTheClockOf(times: Locator, timezone: string): Promise<void> {
  const shown = await shownTimes(times);

  expect(shown.length).toBeGreaterThan(0);
  expect(shown.map(({ label }) => label)).toEqual(
    shown.map(({ start }) => datetimeLocal(start, timezone).slice(11)),
  );
  for (const { label } of shown) {
    expect(label >= '08:00' && label < '18:00', `${label} is inside the seeded hours`).toBe(true);
  }
}

test('hours the admin saves open their slots in the preview and on /book', async ({
  page,
  browser,
}) => {
  const preview = await openAvailability(page);
  const lateSlot = preview.locator('time').filter({ hasText: '19:00' });
  await expect(lateSlot).toHaveCount(0);

  const hours = page.getByRole('form', { name: 'Business hours' });
  for (const window of await hours.getByRole('group', { name: / window 1$/ }).all()) {
    await window.getByLabel('Closes').fill('20:00');
  }
  await hours.getByRole('button', { name: 'Save hours' }).click();
  await expect(hours.getByRole('status')).toHaveText('Business hours saved.');

  await expect(lateSlot.first()).toBeVisible();

  await withPatient(browser, async (patient) => {
    await openWeek(patient, 1);
    await expect(slotButtons(patient).filter({ hasText: '19:00' }).first()).toBeVisible();
  });
});

test('a timezone the admin saves keeps the hours and moves the slots to its clock', async ({
  page,
  browser,
}) => {
  const preview = await openAvailability(page);

  const settings = page.getByRole('form', { name: 'Practice settings' });
  await settings.getByLabel('Timezone').fill(NEW_TIMEZONE);
  await settings.getByRole('button', { name: 'Save settings' }).click();
  await expect(settings.getByRole('status')).toHaveText('Practice settings saved.');

  await expect(preview.getByText(`Times are shown in ${NEW_TIMEZONE}.`)).toBeVisible();
  await expectOnTheClockOf(preview.locator('time'), NEW_TIMEZONE);

  await withPatient(browser, async (patient) => {
    await openWeek(patient, 1);
    await expect(patient.getByText(`Times are shown in ${NEW_TIMEZONE}.`)).toBeVisible();
    await expectOnTheClockOf(slotButtons(patient).locator('time'), NEW_TIMEZONE);
  });
});
