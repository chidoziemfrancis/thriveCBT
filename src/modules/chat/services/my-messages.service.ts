import { Injectable } from '@nestjs/common';

import { MessageSender } from '../../../generated/prisma/client.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { CHAT_ERRORS } from '../../../shared/errors/codes/chat.errors.js';
import type {
  MessageDto,
  MessagePage,
  MessagePageQuery,
  ReadUpTo,
  SendMessage,
} from '../dto/message.dto.js';
import {
  MessagesRepository,
  type Thread,
} from '../repositories/messages.repository.js';
import { MessagesService } from './messages.service.js';

/** A student's chat with whoever is their researcher now. */
@Injectable()
export class MyMessagesService {
  constructor(
    private readonly repository: MessagesRepository,
    private readonly messages: MessagesService,
  ) {}

  private async thread(studentId: string): Promise<Thread | null> {
    const researcherId = await this.repository.researcherOf(studentId);
    return researcherId ? { studentId, researcherId } : null;
  }

  private async threadOrFail(studentId: string): Promise<Thread> {
    const thread = await this.thread(studentId);
    if (!thread) throw new AppError(CHAT_ERRORS.NO_RESEARCHER);
    return thread;
  }

  /** Empty until the student is matched. */
  async page(studentId: string, query: MessagePageQuery): Promise<MessagePage> {
    const thread = await this.thread(studentId);
    if (!thread) return { items: [], hasMore: false };
    return this.messages.page(thread, query);
  }

  async send(studentId: string, body: SendMessage): Promise<MessageDto> {
    return this.messages.send(
      await this.threadOrFail(studentId),
      MessageSender.STUDENT,
      body,
    );
  }

  async markRead(studentId: string, body: ReadUpTo): Promise<void> {
    return this.messages.markRead(
      await this.threadOrFail(studentId),
      MessageSender.STUDENT,
      body,
    );
  }
}
