import { Module } from '@nestjs/common';

import { EmailModule } from '../../integrations/email/email.module.js';
import { UsersModule } from '../users/users.module.js';
import { ResearcherAlertsController } from './controllers/researcher-alerts.controller.js';
import { AlertsRepository } from './repositories/alerts.repository.js';
import { AlertsService } from './services/alerts.service.js';
import { ResearcherAlertsService } from './services/researcher-alerts.service.js';

@Module({
  imports: [EmailModule, UsersModule],
  controllers: [ResearcherAlertsController],
  providers: [AlertsService, ResearcherAlertsService, AlertsRepository],
  exports: [AlertsService],
})
export class AlertsModule {}
