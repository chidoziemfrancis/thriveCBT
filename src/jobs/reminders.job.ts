import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../config/config.service.js';
import { RemindersService } from '../modules/notifications/services/reminders.service.js';
import { runJob } from './run-job.js';

@Injectable()
export class RemindersJob {
  constructor(
    private readonly reminders: RemindersService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(RemindersJob.name);
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  run(): Promise<void> {
    return runJob('reminders', this.config, this.logger, () =>
      this.reminders.sendDue(),
    );
  }
}
