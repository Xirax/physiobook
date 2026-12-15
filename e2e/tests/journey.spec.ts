import { expect, test } from '@playwright/test';

import { logIn, logOut, newPatient, register } from './support/auth.js';
import { bookFirstSlotNextWeek } from './support/booking.js';

test('register, book a slot, see it in the panel, cancel it, and find it after logging back in', async ({
  page,
}) => {
  const patient = newPatient();
  await register(page, patient);

  const booked = await bookFirstSlotNextWeek(page);
  await page.getByRole('link', { name: 'See your appointments' }).click();
  await expect(page).toHaveURL(/\/my-appointments$/);

  const row = page
    .getByRole('listitem')
    .filter({ has: page.locator(`time[datetime="${booked.start}"]`) });
  const countdown = page.getByRole('region', { name: 'Next appointment' });
  await expect(row).toHaveCount(1);
  await expect(countdown.getByRole('timer')).toHaveText(/^\d+ days? \d+ hours?$/);
  await expect(countdown.locator(`time[datetime="${booked.start}"]`)).toBeVisible();

  await row.getByRole('button', { name: /^Cancel appointment on / }).click();
  await page
    .getByRole('dialog', { name: 'Cancel this appointment?' })
    .getByRole('button', { name: 'Cancel appointment' })
    .click();

  await expect(page.getByRole('status').filter({ hasText: /^Cancelled / })).toBeVisible();
  await expect(row.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(row.getByRole('button', { name: /^Cancel appointment on / })).toHaveCount(0);
  await expect(countdown).toHaveCount(0);

  await logOut(page);
  await logIn(page, patient);
  await expect(page).toHaveURL(/\/my-appointments$/);
  await expect(row.getByText('Cancelled', { exact: true })).toBeVisible();
});
