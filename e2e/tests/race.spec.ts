import { expect, test, type Page } from '@playwright/test';

import { admin, newPatient, register } from './support/auth.js';
import { firstOpenSlot, openWeek, type PickedSlot } from './support/booking.js';
import { activeOccupancyAt } from './support/database.js';

const booked = (page: Page) => page.getByRole('status').filter({ hasText: 'Booked:' });

const taken = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Someone else has just booked that slot' });

async function poiseOnSlot(page: Page, slot: PickedSlot) {
  await page.getByRole('button', { name: slot.label, exact: true }).click();

  return page
    .getByRole('dialog', { name: 'Book this appointment?' })
    .getByRole('button', { name: 'Book appointment' });
}

test('two patients confirming one slot together: one books it, the other is told it is taken', async ({
  browser,
}) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);

  try {
    const patients = await Promise.all(contexts.map((context) => context.newPage()));
    for (const page of patients) await register(page, newPatient());

    for (const page of patients) await openWeek(page, 1);
    const slot = await firstOpenSlot(patients[0]!);

    const confirms = await Promise.all(patients.map((page) => poiseOnSlot(page, slot)));
    await Promise.all(confirms.map((confirm) => confirm.click()));

    for (const page of patients) await expect(booked(page).or(taken(page))).toBeVisible();

    const won = await Promise.all(patients.map((page) => booked(page).isVisible()));
    expect(won.filter(Boolean)).toHaveLength(1);

    const loser = patients[won.indexOf(false)]!;
    await expect(taken(loser)).toBeVisible();
    await expect(loser.getByRole('button', { name: slot.label, exact: true })).toHaveCount(0);

    expect(await activeOccupancyAt(slot.start, admin.email)).toEqual({
      blocks: 1,
      appointments: 1,
    });
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
