import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import type { PgBoss } from 'pg-boss';

import { createJobQueue, type JobQueue, startBoss } from '../jobs/boss.js';

declare module 'fastify' {
  interface FastifyInstance {
    jobs: JobQueue;
  }
}

export interface JobsPluginOptions {
  boss: PgBoss;
}

async function jobsPlugin(app: FastifyInstance, { boss }: JobsPluginOptions): Promise<void> {
  await startBoss(boss);

  app.decorate('jobs', createJobQueue(boss));

  app.addHook('onClose', async () => {
    await boss.stop();
  });
}

export default fp(jobsPlugin, { name: 'jobs' });
