import { randomUUID } from 'node:crypto';

import { expect, type Page } from '@playwright/test';

export interface Credentials {
  email: string;
  password: string;
}

export interface Patient extends Credentials {
  fullName: string;
}

export const admin: Credentials = {
  email: process.env['E2E_ADMIN_EMAIL'] ?? 'admin@physiobook.local',
  password: process.env['E2E_ADMIN_PASSWORD'] ?? 'ChangeMe123!',
};

export function newPatient(): Patient {
  const id = randomUUID().slice(0, 8);

  return {
    fullName: `E2E Patient ${id}`,
    email: `e2e-${id}@physiobook.test`,
    password: `e2e-password-${id}`,
  };
}

export async function register(page: Page, patient: Patient): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(patient.fullName);
  await page.getByLabel('Email').fill(patient.email);
  await page.getByLabel('Password').fill(patient.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/my-appointments$/);
}

export async function logIn(page: Page, credentials: Credentials): Promise<void> {
  await page.goto('/login');
  await submitLogin(page, credentials);
}

export async function submitLogin(page: Page, credentials: Credentials): Promise<void> {
  await page.getByLabel('Email').fill(credentials.email);
  await page.getByLabel('Password').fill(credentials.password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

export async function logOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Log out' }).click();

  await expect(page).toHaveURL(/\/login$/);
}
