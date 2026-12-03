import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../config/config.service.js';
import { AlertsService } from '../modules/alerts/services/alerts.service.js';
import { RemindersService } from '../modules/notifications/services/reminders.service.js';
import { runJob } from './run-job.js';

@Injectable()
export class RemindersJob {
  constructor(
    private readonly reminders: RemindersService,
    private readonly alerts: AlertsService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(RemindersJob.name);
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async run(): Promise<void> {
    await runJob('escalations', this.config, this.logger, () =>
      this.alerts.escalateUnopened(),
    );
    await runJob('reminders', this.config, this.logger, () =>
      this.reminders.sendDue(),
    );
  }
}
