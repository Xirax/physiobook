import Fastify, { type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { createBoss, createJobFastForward } from './jobs/boss.js';
import { appointmentsRoutes } from './modules/appointments/appointments.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { businessHoursRoutes } from './modules/availability/business-hours.routes.js';
import { slotsRoutes } from './modules/availability/slots.routes.js';
import { timeOffRoutes } from './modules/availability/time-off.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { e2eRoutes } from './modules/e2e/e2e.routes.js';
import { settingsRoutes } from './modules/settings/settings.routes.js';
import authPlugin from './plugins/auth.js';
import cookiePlugin from './plugins/cookie.js';
import databasePlugin from './plugins/db.js';
import errorHandlerPlugin from './plugins/error-handler.js';
import jobsPlugin from './plugins/jobs.js';
import rateLimitPlugin from './plugins/rate-limit.js';

export interface RateLimitOptions {
  max: number;
  refreshMax: number;
  bookingMax: number;
  timeWindow: number | string;
}

export interface BuildServerOptions {
  logger?: boolean;
  databaseUrl: string;
  databasePoolMax?: number;
  jwtSecret: string;
  jwtTtlSeconds: number;
  refreshTtlSeconds: number;
  secureCookies: boolean;
  rateLimit: RateLimitOptions;
  trustProxy: boolean | number | string[];
  e2eHooks?: boolean;

  now?: () => Date;
}
export async function buildServer(options: BuildServerOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? true,
    trustProxy: options.trustProxy,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(errorHandlerPlugin);
  await app.register(databasePlugin, {
    connectionString: options.databaseUrl,
    ...(options.databasePoolMax === undefined ? {} : { poolMax: options.databasePoolMax }),
  });
  const boss = createBoss({
    connectionString: options.databaseUrl,
    role: 'api',
    onError: (error) => {
      app.log.error(error, 'pg-boss error');
    },
  });
  await app.register(jobsPlugin, { boss });
  await app.register(cookiePlugin, { secure: options.secureCookies });
  await app.register(rateLimitPlugin, options.rateLimit);
  await app.register(authPlugin, {
    jwtSecret: options.jwtSecret,
    ...(options.now === undefined ? {} : { now: options.now }),
  });

  app.get('/health', () => ({ status: 'ok' }));

  await app.register(authRoutes, {
    jwtSecret: options.jwtSecret,
    jwtTtlSeconds: options.jwtTtlSeconds,
    refreshTtlSeconds: options.refreshTtlSeconds,
    refreshRateLimitMax: options.rateLimit.refreshMax,
    ...(options.now === undefined ? {} : { now: options.now }),
  });

  await app.register(settingsRoutes);
  await app.register(businessHoursRoutes);
  await app.register(slotsRoutes, options.now === undefined ? {} : { now: options.now });
  await app.register(timeOffRoutes, options.now === undefined ? {} : { now: options.now });
  await app.register(dashboardRoutes);
  await app.register(appointmentsRoutes, {
    bookingRateLimitMax: options.rateLimit.bookingMax,
    ...(options.now === undefined ? {} : { now: options.now }),
  });

  if (options.e2eHooks === true) {
    await app.register(e2eRoutes, { fastForward: createJobFastForward(boss) });
  }

  return app;
}
