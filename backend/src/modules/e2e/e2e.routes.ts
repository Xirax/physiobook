import { appointmentParamsSchema, errorResponseSchema } from '@physiobook/shared';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { JobFastForward } from '../../jobs/boss.js';

import { fireReminder } from './e2e.service.js';

export interface E2eRoutesOptions {
  fastForward: JobFastForward;
}

/** Test-only: registered by buildServer under E2E_HOOKS, which production refuses. */
export async function e2eRoutes(
  app: FastifyInstance,
  { fastForward }: E2eRoutesOptions,
): Promise<void> {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.post(
    '/e2e/reminders/:id/fire',
    {
      schema: {
        params: appointmentParamsSchema,
        response: {
          204: z.void(),
          400: errorResponseSchema,
          404: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      await fireReminder(request.params.id, fastForward);

      return reply.status(204).send();
    },
  );
}
