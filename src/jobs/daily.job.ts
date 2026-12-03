import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../config/config.service.js';
import { PushTokensService } from '../modules/notifications/services/push-tokens.service.js';
import { InactivityService } from '../modules/researcher/inactivity/services/inactivity.service.js';
import { runJob } from './run-job.js';

const STUDY_TIME_ZONE = 'Africa/Lagos';

@Injectable()
export class DailyJob {
  constructor(
    private readonly inactivity: InactivityService,
    private readonly tokens: PushTokensService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(DailyJob.name);
  }

  // Morning, so researchers see new inactivity alerts at the start of their day.
  @Cron('0 8 * * *', { timeZone: STUDY_TIME_ZONE })
  inactive(): Promise<void> {
    return runJob('inactivity', this.config, this.logger, async () => {
      const raised = await this.inactivity.raiseInactiveAlerts();
      this.logger.info({ raised }, 'Inactivity alerts checked');
    });
  }

  @Cron('0 3 * * *', { timeZone: STUDY_TIME_ZONE })
  cleanUp(): Promise<void> {
    return runJob('clean-up', this.config, this.logger, async () => {
      const cleared = await this.tokens.clearOld();
      this.logger.info(cleared, 'Old push tokens and sent reminders cleared');
    });
  }
}
