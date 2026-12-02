import { Injectable } from '@nestjs/common';

import { MessageSender } from '../../../generated/prisma/client.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import type {
  ConversationDto,
  Conversations,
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

/** Flagged first, then unread, then the newest message; quiet conversations last, by name. */
function inboxOrder(a: ConversationDto, b: ConversationDto): number {
  if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
  if (a.unread > 0 !== b.unread > 0) return a.unread > 0 ? -1 : 1;
  const at = a.lastMessage?.sentAt ?? '';
  const bt = b.lastMessage?.sentAt ?? '';
  if (at !== bt) return bt.localeCompare(at);
  return (a.studentName ?? '').localeCompare(b.studentName ?? '');
}

/** A researcher's chats, only ever with their own students. */
@Injectable()
export class ConversationsService {
  constructor(
    private readonly repository: MessagesRepository,
    private readonly messages: MessagesService,
  ) {}

  private async thread(
    researcherId: string,
    studentId: string,
  ): Promise<Thread> {
    if (!(await this.repository.isMatched(researcherId, studentId)))
      throw new AppError(COMMON_ERRORS.NOT_FOUND);
    return { studentId, researcherId };
  }

  /** One row per student in the caseload, whether or not they've talked yet. */
  async list(researcherId: string): Promise<Conversations> {
    const students = await this.repository.caseload(researcherId);
    const ids = students.map((s) => s.studentId);
    const [last, unread, followUps] = await Promise.all([
      this.repository.lastMessages(researcherId, ids),
      this.repository.unread(researcherId, MessageSender.STUDENT),
      this.repository.followUps(researcherId),
    ]);
    const lastBy = new Map(last.map((row) => [row.studentId, row]));
    const items = students.map((s): ConversationDto => {
      const theirs = unread.filter((u) => u.studentId === s.studentId);
      const lastRow = lastBy.get(s.studentId);
      return {
        studentId: s.studentId,
        studentName: s.student.studentProfile?.name ?? null,
        lastMessage: lastRow ? this.messages.toDto(lastRow) : null,
        unread: theirs.reduce((sum, u) => sum + u._count._all, 0),
        flagged: theirs.some((u) => u.flagged),
        followUp: followUps.has(s.studentId),
      };
    });
    return { items: items.sort(inboxOrder) };
  }

  async page(
    researcherId: string,
    studentId: string,
    query: MessagePageQuery,
  ): Promise<MessagePage> {
    return this.messages.page(
      await this.thread(researcherId, studentId),
      query,
    );
  }

  async send(
    researcherId: string,
    studentId: string,
    body: SendMessage,
  ): Promise<MessageDto> {
    return this.messages.send(
      await this.thread(researcherId, studentId),
      MessageSender.RESEARCHER,
      body,
    );
  }

  async markRead(
    researcherId: string,
    studentId: string,
    body: ReadUpTo,
  ): Promise<void> {
    return this.messages.markRead(
      await this.thread(researcherId, studentId),
      MessageSender.RESEARCHER,
      body,
    );
  }

  async setFollowUp(
    researcherId: string,
    studentId: string,
    followUp: boolean,
  ): Promise<void> {
    await this.thread(researcherId, studentId);
    await this.repository.setFollowUp(researcherId, studentId, followUp);
  }
}
