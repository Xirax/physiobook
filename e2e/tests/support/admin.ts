import { expect, test as base, type Page } from '@playwright/test';

import { admin, logIn } from './auth.js';

export const test = base.extend<{ adminPage: Page }>({
  adminPage: async ({ browser }, use) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await logIn(page, admin);
    await expect(page).toHaveURL(/\/admin$/);

    await use(page);

    await context.close();
  },
});

export function cancelButton(page: Page, patientName: string) {
  return page.getByRole('button', {
    name: new RegExp(`^Cancel ${patientName}’s appointment on `),
  });
}

export async function hardCancel(page: Page, patientName: string): Promise<void> {
  await cancelButton(page, patientName).click();
  await page
    .getByRole('dialog', { name: 'Cancel this appointment?' })
    .getByRole('button', { name: 'Cancel appointment' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: /^Cancelled / })).toBeVisible();
}
