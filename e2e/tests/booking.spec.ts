import { expect, test } from '@playwright/test';

import { newPatient, register } from './support/auth.js';
import { bookFirstSlotNextWeek, openWeek } from './support/booking.js';

test('a patient books an open slot and it leaves the picker for good', async ({ page }) => {
  await register(page, newPatient());

  const slot = await bookFirstSlotNextWeek(page);

  await expect(page.getByRole('button', { name: slot.label, exact: true })).toHaveCount(0);

  await openWeek(page, 1);
  await expect(page.getByRole('button', { name: slot.label, exact: true })).toHaveCount(0);
});
