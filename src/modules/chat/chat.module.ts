import { Module } from '@nestjs/common';

import { ConversationsController } from './controllers/conversations.controller.js';
import { MyMessagesController } from './controllers/my-messages.controller.js';
import { MessagesRepository } from './repositories/messages.repository.js';
import { ConversationsService } from './services/conversations.service.js';
import { MessagesService } from './services/messages.service.js';
import { MyMessagesService } from './services/my-messages.service.js';

@Module({
  controllers: [MyMessagesController, ConversationsController],
  providers: [
    MessagesRepository,
    MessagesService,
    MyMessagesService,
    ConversationsService,
  ],
  exports: [MessagesRepository],
})
export class ChatModule {}
