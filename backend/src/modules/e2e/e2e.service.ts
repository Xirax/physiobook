import { type JobFastForward, QUEUES } from '../../jobs/boss.js';
import { NotFoundError } from '../../lib/errors.js';

export async function fireReminder(appointmentId: string, jobs: JobFastForward): Promise<void> {
  const fired = await jobs.runNow(QUEUES.sendReminder, { appointmentId });

  if (fired === 0) throw new NotFoundError('No reminder is waiting for this appointment');
}
