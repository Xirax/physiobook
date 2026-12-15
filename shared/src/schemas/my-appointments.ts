import { z } from 'zod';

import { appointmentSchema } from './appointment.js';

export const MY_APPOINTMENTS_PAST_LIMIT_DEFAULT = 20;
export const MY_APPOINTMENTS_PAST_LIMIT_MAX = 100;

/** `limit` caps the past list only; upcoming is always returned whole. */
export const myAppointmentsQuerySchema = z.strictObject({
  limit: z.coerce
    .number({ message: 'Enter a whole number of past appointments' })
    .int({ message: 'Enter a whole number of past appointments' })
    .min(1, { message: 'Ask for at least 1 past appointment' })
    .max(MY_APPOINTMENTS_PAST_LIMIT_MAX, {
      message: `Ask for at most ${MY_APPOINTMENTS_PAST_LIMIT_MAX} past appointments`,
    })
    .default(MY_APPOINTMENTS_PAST_LIMIT_DEFAULT),
});

export const upcomingAppointmentSchema = appointmentSchema.extend({
  can_cancel: z.boolean(),
  cancellable_until: z.iso.datetime(),
});

export const myAppointmentsResponseSchema = z.strictObject({
  upcoming: z.array(upcomingAppointmentSchema),
  past: z.array(appointmentSchema),
});
