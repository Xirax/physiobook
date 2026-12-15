import { type APIRequestContext, expect } from '@playwright/test';

export async function fireReminder(
  request: APIRequestContext,
  appointmentId: string,
): Promise<void> {
  const response = await request.post(`/e2e/reminders/${appointmentId}/fire`);

  expect(response.status(), 'Is E2E_HOOKS=true in the stack under test?').toBe(204);
}
