import type { z } from 'zod';

import type {
  myAppointmentsQuerySchema,
  myAppointmentsResponseSchema,
  upcomingAppointmentSchema,
} from '../schemas/my-appointments.js';

export type MyAppointmentsQuery = z.infer<typeof myAppointmentsQuerySchema>;
export type UpcomingAppointment = z.infer<typeof upcomingAppointmentSchema>;
export type MyAppointmentsResponse = z.infer<typeof myAppointmentsResponseSchema>;
