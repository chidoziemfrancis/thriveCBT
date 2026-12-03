import type { PinoLogger } from 'nestjs-pino';

import type { ConfigService } from '../config/config.service.js';

const running = new Set<string>();

/** Runs a job unless jobs are off or the last run of it hasn't finished. Never throws. */
export async function runJob(
  name: string,
  config: ConfigService,
  logger: PinoLogger,
  job: () => Promise<unknown>,
): Promise<void> {
  if (!config.get('JOBS_ENABLED') || running.has(name)) return;
  running.add(name);
  try {
    await job();
  } catch (err) {
    logger.error({ err, job: name }, 'Job failed');
  } finally {
    running.delete(name);
  }
}
