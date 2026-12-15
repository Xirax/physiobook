import { createTimeOffRequestSchema } from '@physiobook/shared';
import type { CreateTimeOffRequest } from '@physiobook/shared';
import { z } from 'zod';

import { practiceInstant } from '../../lib/practice-time';

export type TimeOffFormValues = { start: string; end: string; note: string };

export const emptyTimeOff: TimeOffFormValues = { start: '', end: '', note: '' };

const MISSING = { start: 'Enter when the time off starts', end: 'Enter when the time off ends' };

/** Only for values the form schema has accepted, so both times exist on the practice clock. */
export function timeOffRequest(
  { start, end, note }: TimeOffFormValues,
  timezone: string,
): CreateTimeOffRequest {
  const trimmed = note.trim();

  return {
    start: practiceInstant(start, timezone) ?? start,
    end: practiceInstant(end, timezone) ?? end,
    ...(trimmed === '' ? {} : { note: trimmed }),
  };
}

/** The shared request rules, after reading both times on the practice's wall clock. */
export function timeOffFormSchema(timezone: string): z.ZodType<TimeOffFormValues> {
  return z
    .object({ start: z.string(), end: z.string(), note: z.string() })
    .superRefine((values, context) => {
      let readable = true;

      for (const field of ['start', 'end'] as const) {
        const message =
          values[field] === ''
            ? MISSING[field]
            : practiceInstant(values[field], timezone) === null
              ? `That time does not exist in ${timezone}: the clocks go forward`
              : null;

        if (message !== null) {
          readable = false;
          context.addIssue({ code: 'custom', path: [field], message });
        }
      }

      if (!readable) return;

      const parsed = createTimeOffRequestSchema.safeParse(timeOffRequest(values, timezone));

      for (const { path, message } of parsed.error?.issues ?? []) {
        context.addIssue({ code: 'custom', path, message });
      }
    });
}
