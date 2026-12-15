import { expect, test } from '@playwright/test';

import { admin, logIn, logOut, newPatient, register, submitLogin } from './support/auth.js';

test('a new patient is logged in by registering, and stays logged in across a reload', async ({
  page,
}) => {
  const patient = newPatient();

  await register(page, patient);
  await expect(page.getByRole('heading', { name: 'Your appointments' })).toBeVisible();
  await expect(page.getByText(patient.fullName)).toBeVisible();

  const visited: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
  });

  await page.reload();

  await expect(page.getByText(patient.fullName)).toBeVisible();
  await expect(page).toHaveURL(/\/my-appointments$/);
  expect(visited).not.toContain('/login');
});

test('a patient who logs out loses the guarded pages and gets them back by logging in', async ({
  page,
}) => {
  const patient = newPatient();
  await register(page, patient);

  await logOut(page);
  await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0);

  await page.goto('/book');
  await expect(page).toHaveURL(/\/login$/);

  await submitLogin(page, patient);
  await expect(page).toHaveURL(/\/book$/);
  await expect(page.getByText(patient.fullName)).toBeVisible();
});

test('the admin logs in through the same form and lands in the admin area', async ({ page }) => {
  await logIn(page, admin);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
});
