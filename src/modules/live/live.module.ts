import { Module } from '@nestjs/common';

import { ChatModule } from '../chat/chat.module.js';
import { LiveGateway } from './gateways/live.gateway.js';
import { LiveAuthService } from './services/live-auth.service.js';
import { LiveConnectionsService } from './services/live-connections.service.js';

@Module({
  imports: [ChatModule],
  providers: [LiveGateway, LiveAuthService, LiveConnectionsService],
  exports: [LiveConnectionsService],
})
export class LiveModule {}
