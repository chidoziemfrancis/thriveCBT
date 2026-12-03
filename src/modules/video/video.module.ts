import { Module } from '@nestjs/common';

import { VideoModule as VideoIntegrationModule } from '../../integrations/video/video.module.js';
import {
  MyCallsController,
  ResearcherCallsController,
} from './controllers/calls.controller.js';
import { CallsRepository } from './repositories/calls.repository.js';
import { CallsService } from './services/calls.service.js';

@Module({
  imports: [VideoIntegrationModule],
  controllers: [MyCallsController, ResearcherCallsController],
  providers: [CallsRepository, CallsService],
})
export class VideoModule {}
