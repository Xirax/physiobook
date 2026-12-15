import { expect } from '@playwright/test';

import { hardCancel, test } from './support/admin.js';
import { admin, newPatient, register } from './support/auth.js';
import {
  bookFirstSlotNextWeek,
  bookSlot,
  consecutiveOpenSlots,
  openWeek,
  type PickedSlot,
} from './support/booking.js';
import { mailText, waitForMail } from './support/mailpit.js';
import { datetimeLocal, practiceTimezone } from './support/practice-clock.js';
import { fireReminder } from './support/reminders.js';

const clockTime = (slot: PickedSlot, timezone: string, addHours = 0) =>
  datetimeLocal(slot.start, timezone, addHours).slice(-5);

test('a patient gets a reminder for their appointment', async ({ page, request }) => {
  const patient = newPatient();
  await register(page, patient);
  const booked = await bookFirstSlotNextWeek(page);
  const timezone = await practiceTimezone(page);

  await fireReminder(request, booked.appointmentId);

  const [mail] = await waitForMail(
    request,
    `to:"${patient.email}" subject:"Reminder: your appointment"`,
  );
  expect(mail?.To.map(({ Address }) => Address)).toEqual([patient.email]);
  expect(mail?.Subject).toMatch(new RegExp(` at ${clockTime(booked, timezone)}$`));
  expect(await mailText(request, mail!.ID)).toContain(`Hi ${patient.fullName},`);
});

test('back-to-back appointments reach the admin as one grouped reminder', async ({
  page,
  request,
}) => {
  const patient = newPatient();
  await register(page, patient);
  await openWeek(page, 3);
  const timezone = await practiceTimezone(page);

  // The free hours either side keep any other appointment out of this run.
  const [, firstSlot, secondSlot] = await consecutiveOpenSlots(page, 4);
  const first = await bookSlot(page, firstSlot!);
  const second = await bookSlot(page, secondSlot!);

  // The later one first, so a wrongly sent second admin mail would land before we count.
  await fireReminder(request, second.appointmentId);
  await waitForMail(request, `to:"${patient.email}" subject:"Reminder: your appointment"`);
  await fireReminder(request, first.appointmentId);
  await waitForMail(request, `to:"${patient.email}" subject:"Reminder: your appointment"`, 2);

  const [mail] = await waitForMail(request, `to:"${admin.email}" "${patient.fullName}"`);
  expect(mail?.Subject).toMatch(
    new RegExp(`^Reminder: 2 appointments starting at ${clockTime(first, timezone)} on `),
  );
  const text = await mailText(request, mail!.ID);
  for (const slot of [first, second]) {
    expect(text).toContain(
      `${clockTime(slot, timezone)}–${clockTime(slot, timezone, 1)} · ${patient.fullName}`,
    );
  }
});

test('a hard-cancel from the dashboard emails the patient', async ({
  page,
  adminPage,
  request,
}) => {
  const patient = newPatient();
  await register(page, patient);
  const booked = await bookFirstSlotNextWeek(page);
  const timezone = await practiceTimezone(page);

  await adminPage.goto('/admin');
  await hardCancel(adminPage, patient.fullName);

  const [mail] = await waitForMail(
    request,
    `to:"${patient.email}" subject:"Cancelled: your appointment"`,
  );
  expect(mail?.To.map(({ Address }) => Address)).toEqual([patient.email]);
  expect(mail?.Subject).toMatch(new RegExp(` at ${clockTime(booked, timezone)}$`));
  expect(await mailText(request, mail!.ID)).toContain('the clinic has cancelled your');
});
