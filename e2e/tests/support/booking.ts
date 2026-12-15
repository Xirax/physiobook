import { expect, type Locator, type Page } from '@playwright/test';

export interface PickedSlot {
  label: string;
  start: string;
}

export function slotButtons(page: Page): Locator {
  return page.getByRole('button').filter({ has: page.locator('time') });
}

export async function openWeek(page: Page, weeksAhead: number): Promise<void> {
  await page.goto('/book');
  for (let week = 0; week < weeksAhead; week += 1) {
    await page.getByRole('button', { name: 'Next week' }).click();
  }
  await expect(slotButtons(page).first()).toBeVisible();
}

async function readSlot(button: Locator): Promise<PickedSlot> {
  const label = await button.getAttribute('aria-label');
  const start = await button.locator('time').getAttribute('datetime');
  if (label === null || start === null) throw new Error('A slot button lost its label or time.');

  return { label, start };
}

export function firstOpenSlot(page: Page): Promise<PickedSlot> {
  return readSlot(slotButtons(page).first());
}

export interface BookedSlot extends PickedSlot {
  appointmentId: string;
}

const HOUR_MS = 3_600_000;

export async function openSlots(page: Page): Promise<PickedSlot[]> {
  const slots: PickedSlot[] = [];
  for (const button of await slotButtons(page).all()) {
    slots.push(await readSlot(button));
  }

  return slots;
}

export async function consecutiveOpenSlots(page: Page, count: number): Promise<PickedSlot[]> {
  const slots = await openSlots(page);
  const startsAt = (index: number) => Date.parse(slots[index]?.start ?? '');

  for (let first = 0; first + count <= slots.length; first += 1) {
    const run = slots.slice(first, first + count);
    if (run.every((_, offset) => startsAt(first + offset) === startsAt(first) + offset * HOUR_MS)) {
      return run;
    }
  }

  throw new Error(`No ${String(count)} back-to-back open slots this week.`);
}

export async function bookSlot(page: Page, slot: PickedSlot): Promise<BookedSlot> {
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/appointments',
  );

  await page.getByRole('button', { name: slot.label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Book this appointment?' });
  await dialog.getByRole('button', { name: 'Book appointment' }).click();

  const response = await created;
  expect(response.status()).toBe(201);
  const { id } = (await response.json()) as { id: string };
  await expect(page.getByRole('status').filter({ hasText: 'Booked:' })).toBeVisible();

  return { ...slot, appointmentId: id };
}

export async function bookFirstSlotNextWeek(page: Page): Promise<BookedSlot> {
  await openWeek(page, 1);

  return bookSlot(page, await firstOpenSlot(page));
}
