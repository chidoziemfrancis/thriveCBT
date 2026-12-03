import { Module } from '@nestjs/common';

import { PushModule } from '../../integrations/push/push.module.js';
import { LiveModule } from '../live/live.module.js';
import { ResearcherModule } from '../researcher/researcher.module.js';
import { PushTokensController } from './controllers/push-tokens.controller.js';
import { PushRepository } from './repositories/push.repository.js';
import { EventPushesService } from './services/event-pushes.service.js';
import { NotifierService } from './services/notifier.service.js';
import { PushTokensService } from './services/push-tokens.service.js';
import { RemindersService } from './services/reminders.service.js';

@Module({
  imports: [PushModule, LiveModule, ResearcherModule],
  controllers: [PushTokensController],
  providers: [
    PushRepository,
    NotifierService,
    PushTokensService,
    EventPushesService,
    RemindersService,
  ],
  exports: [RemindersService, PushTokensService],
})
export class NotificationsModule {}
