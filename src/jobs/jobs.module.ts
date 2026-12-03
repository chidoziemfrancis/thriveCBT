import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';

import { AlertsModule } from '../modules/alerts/alerts.module.js';
import { NotificationsModule } from '../modules/notifications/notifications.module.js';
import { ResearcherModule } from '../modules/researcher/researcher.module.js';
import { DailyJob } from './daily.job.js';
import { RemindersJob } from './reminders.job.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    AlertsModule,
    NotificationsModule,
    ResearcherModule,
  ],
  providers: [RemindersJob, DailyJob],
})
export class JobsModule {}
