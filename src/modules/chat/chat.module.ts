import { Module } from '@nestjs/common';

import { MyMessagesController } from './controllers/my-messages.controller.js';
import { MessagesRepository } from './repositories/messages.repository.js';
import { MessagesService } from './services/messages.service.js';
import { MyMessagesService } from './services/my-messages.service.js';

@Module({
  controllers: [MyMessagesController],
  providers: [MessagesRepository, MessagesService, MyMessagesService],
})
export class ChatModule {}
