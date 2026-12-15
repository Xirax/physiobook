import {
  adminAppointmentsQuerySchema,
  adminAppointmentsResponseSchema,
  appointmentParamsSchema,
  appointmentSchema,
  bookAppointmentRequestSchema,
  errorResponseSchema,
  myAppointmentsQuerySchema,
  myAppointmentsResponseSchema,
} from '@physiobook/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { authenticatedUser } from '../../plugins/auth.js';
import { rateLimitedPerUserRoute } from '../../plugins/rate-limit.js';

import { listAdminAppointments } from './admin-appointments.service.js';
import {
  adminCancelAppointment,
  bookAppointment,
  cancelAppointment,
} from './appointments.service.js';
import { listMyAppointments } from './my-appointments.service.js';

export interface AppointmentsRoutesOptions {
  bookingRateLimitMax: number;
  now?: () => Date;
}

export async function appointmentsRoutes(
  app: FastifyInstance,
  { bookingRateLimitMax, now = () => new Date() }: AppointmentsRoutesOptions,
): Promise<void> {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  const dependencies = { db: app.db, now };

  typed.post(
    '/appointments',
    {
      onRequest: app.requireRole('user'),
      config: rateLimitedPerUserRoute(bookingRateLimitMax),
      schema: {
        body: bookAppointmentRequestSchema,
        response: {
          201: appointmentSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
          429: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const { id: userId } = authenticatedUser(request);
      const appointment = await bookAppointment(userId, request.body, {
        ...dependencies,
        jobs: app.jobs,
      });

      return reply.status(201).send(appointment);
    },
  );

  typed.get(
    '/appointments/me',
    {
      onRequest: app.requireRole('user'),
      schema: {
        querystring: myAppointmentsQuerySchema,
        response: {
          200: myAppointmentsResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { id: userId } = authenticatedUser(request);

      return listMyAppointments(userId, request.query, dependencies);
    },
  );

  typed.delete(
    '/appointments/:id',
    {
      onRequest: app.requireRole('user'),
      schema: {
        params: appointmentParamsSchema,
        response: {
          200: appointmentSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { id: userId } = authenticatedUser(request);

      return cancelAppointment(userId, request.params.id, dependencies);
    },
  );

  typed.get(
    '/admin/appointments',
    {
      onRequest: app.requireRole('admin'),
      schema: {
        querystring: adminAppointmentsQuerySchema,
        response: {
          200: adminAppointmentsResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { id: practitionerId } = authenticatedUser(request);

      return listAdminAppointments(practitionerId, request.query, dependencies);
    },
  );

  typed.post(
    '/admin/appointments/:id/cancel',
    {
      onRequest: app.requireRole('admin'),
      schema: {
        params: appointmentParamsSchema,
        response: {
          200: appointmentSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema,
          409: errorResponseSchema,
          422: errorResponseSchema,
        },
      },
    },
    async (request) => {
      const { id: practitionerId } = authenticatedUser(request);

      return adminCancelAppointment(practitionerId, request.params.id, {
        ...dependencies,
        jobs: app.jobs,
      });
    },
  );
}
