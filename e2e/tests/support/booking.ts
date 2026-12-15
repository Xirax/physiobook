import { expect, type Locator, type Page } from '@playwright/test';

export interface PickedSlot {
  label: string;
  start: string;
}

export function slotButtons(page: Page): Locator {
  return page.getByRole('button').filter({ has: page.locator('time') });
}

export async function openNextWeek(page: Page): Promise<void> {
  await page.goto('/book');
  await page.getByRole('button', { name: 'Next week' }).click();
  await expect(slotButtons(page).first()).toBeVisible();
}

export async function bookFirstSlotNextWeek(page: Page): Promise<PickedSlot> {
  await openNextWeek(page);

  const slot = slotButtons(page).first();
  const label = await slot.getAttribute('aria-label');
  const start = await slot.locator('time').getAttribute('datetime');
  if (label === null || start === null) throw new Error('A slot button lost its label or time.');

  await slot.click();
  const dialog = page.getByRole('dialog', { name: 'Book this appointment?' });
  await dialog.getByRole('button', { name: 'Book appointment' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Booked:' })).toBeVisible();

  return { label, start };
}
