import type { Page } from '@playwright/test';

export async function practiceTimezone(page: Page): Promise<string> {
  const hint = await page
    .getByText(/^Times are shown in /)
    .first()
    .textContent();
  const match = /^Times are shown in (.+)\.$/.exec(hint ?? '');
  if (match?.[1] === undefined) throw new Error(`No practice timezone in "${String(hint)}".`);

  return match[1];
}

export function datetimeLocal(iso: string, timezone: string, addHours = 0): string {
  const instant = new Date(Date.parse(iso) + addHours * 3_600_000);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}`;
}
