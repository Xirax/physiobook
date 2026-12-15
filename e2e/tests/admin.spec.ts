import { expect, type Page } from '@playwright/test';

import { cancelButton, hardCancel, test } from './support/admin.js';
import { newPatient, register } from './support/auth.js';
import {
  bookFirstSlotNextWeek,
  firstOpenSlot,
  openWeek,
  type PickedSlot,
} from './support/booking.js';
import { datetimeLocal, practiceTimezone } from './support/practice-clock.js';

async function submitTimeOff(page: Page, slot: PickedSlot, timezone: string): Promise<void> {
  await page.goto('/admin');
  const form = page.getByRole('form', { name: 'Book time off' });

  await form.getByLabel('Starts').fill(datetimeLocal(slot.start, timezone));
  await form.getByLabel('Ends').fill(datetimeLocal(slot.start, timezone, 1));
  await form.getByRole('button', { name: 'Book time off' }).click();
}

function timeOffItem(page: Page, slot: PickedSlot) {
  return page
    .getByRole('list', { name: 'Upcoming time off' })
    .getByRole('listitem')
    .filter({ has: page.locator(`time[datetime="${slot.start}"]`) });
}

test('time off removes its slots from /book, and removing it brings them back', async ({
  page: patient,
  adminPage,
}) => {
  await register(patient, newPatient());

  await openWeek(patient, 2);
  const slot = await firstOpenSlot(patient);
  const timezone = await practiceTimezone(patient);
  const slotButton = patient.getByRole('button', { name: slot.label, exact: true });

  await submitTimeOff(adminPage, slot, timezone);
  await expect(adminPage.getByRole('status').filter({ hasText: 'Time off booked:' })).toBeVisible();
  await expect(timeOffItem(adminPage, slot)).toHaveCount(1);

  await openWeek(patient, 2);
  await expect(slotButton).toHaveCount(0);

  await timeOffItem(adminPage, slot)
    .getByRole('button', { name: /^Remove time off on / })
    .click();
  await expect(
    adminPage.getByRole('status').filter({ hasText: 'Those hours are bookable again' }),
  ).toBeVisible();
  await expect(timeOffItem(adminPage, slot)).toHaveCount(0);

  await openWeek(patient, 2);
  await expect(slotButton).toBeVisible();
});

test('time off over an appointment is refused, and a hard-cancel frees the slot', async ({
  page: patient,
  adminPage,
}) => {
  const details = newPatient();
  await register(patient, details);

  const booked = await bookFirstSlotNextWeek(patient);
  const timezone = await practiceTimezone(patient);

  await submitTimeOff(adminPage, booked, timezone);
  const conflicts = adminPage
    .getByRole('form', { name: 'Book time off' })
    .getByRole('list', { name: 'Overlapping bookings' });
  await expect(conflicts.getByText(/^Appointment: /)).toBeVisible();
  await expect(timeOffItem(adminPage, booked)).toHaveCount(0);

  await hardCancel(adminPage, details.fullName);
  await expect(cancelButton(adminPage, details.fullName)).toHaveCount(0);

  await openWeek(patient, 1);
  await expect(patient.getByRole('button', { name: booked.label, exact: true })).toBeVisible();
});
