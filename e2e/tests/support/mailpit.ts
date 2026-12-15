import { type APIRequestContext, expect } from '@playwright/test';

export interface Mail {
  ID: string;
  Subject: string;
  To: { Address: string }[];
}

function mailpitURL(): string {
  const explicit = process.env['E2E_MAILPIT_URL'];
  if (explicit !== undefined && explicit !== '') return explicit;

  const port = process.env['MAILPIT_UI_PORT'];
  if (port === undefined || port === '') {
    throw new Error('Set E2E_MAILPIT_URL, or MAILPIT_UI_PORT in the root .env, to reach Mailpit.');
  }

  return `http://localhost:${port}`;
}

export async function searchMail(request: APIRequestContext, query: string): Promise<Mail[]> {
  const response = await request.get(`${mailpitURL()}/api/v1/search`, { params: { query } });
  expect(response.ok()).toBe(true);

  return ((await response.json()) as { messages: Mail[] }).messages;
}

export async function waitForMail(
  request: APIRequestContext,
  query: string,
  count = 1,
): Promise<Mail[]> {
  await expect
    .poll(async () => (await searchMail(request, query)).length, { timeout: 30_000 })
    .toBe(count);

  return searchMail(request, query);
}

export async function mailText(request: APIRequestContext, id: string): Promise<string> {
  const response = await request.get(`${mailpitURL()}/api/v1/message/${id}`);
  expect(response.ok()).toBe(true);

  return ((await response.json()) as { Text: string }).Text;
}
