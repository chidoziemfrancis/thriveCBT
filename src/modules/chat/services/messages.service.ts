import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import {
  ALERT_REQUESTED,
  AlertRequestedEvent,
} from '../../../events/alert-requested.event.js';
import {
  CHAT_MESSAGE_SAVED,
  CHAT_READ,
  ChatMessageSavedEvent,
  ChatReadEvent,
} from '../../../events/chat.events.js';
import {
  AlertKind,
  type Message,
  MessageSender,
} from '../../../generated/prisma/client.js';
import { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { CHAT_ERRORS } from '../../../shared/errors/codes/chat.errors.js';
import {
  MAX_MESSAGE_LENGTH,
  type MessageDto,
  type MessagePage,
  type MessagePageQuery,
  PAGE_SIZE,
  type ReadUpTo,
  type SendMessage,
} from '../dto/message.dto.js';
import {
  MessagesRepository,
  type Thread,
} from '../repositories/messages.repository.js';
import { containsRiskWords } from '../utils/risk-words.js';

function isUniqueClash(error: unknown): boolean {
  return (error as { code?: string })?.code === 'P2002';
}

const OTHER = {
  [MessageSender.STUDENT]: MessageSender.RESEARCHER,
  [MessageSender.RESEARCHER]: MessageSender.STUDENT,
} as const;

/**
 * Messages between a student and their researcher. The text is encrypted at rest. A student's
 * message with risk words is never blocked: it's saved, flagged, and their researcher gets an
 * urgent alert.
 */
@Injectable()
export class MessagesService {
  constructor(
    private readonly repository: MessagesRepository,
    private readonly cipher: FieldCipher,
    private readonly events: EventEmitter2,
  ) {}

  toDto(row: Message): MessageDto {
    return {
      id: row.id,
      from: row.sender === MessageSender.STUDENT ? 'student' : 'researcher',
      text: this.cipher.decrypt(row.text),
      sentAt: row.sentAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
      flagged: row.flagged,
    };
  }

  async page(thread: Thread, query: MessagePageQuery): Promise<MessagePage> {
    const before = query.before
      ? await this.repository.findInThread(thread, query.before)
      : undefined;
    if (query.before && !before)
      throw new AppError(CHAT_ERRORS.MESSAGE_NOT_FOUND);
    const rows = await this.repository.page(
      thread,
      PAGE_SIZE + 1,
      before ?? undefined,
    );
    return {
      items: rows
        .slice(0, PAGE_SIZE)
        .reverse()
        .map((row) => this.toDto(row)),
      hasMore: rows.length > PAGE_SIZE,
    };
  }

  /** Sending the same id again returns the message already saved. */
  async send(
    thread: Thread,
    sender: MessageSender,
    body: SendMessage,
    now = new Date(),
  ): Promise<MessageDto> {
    if (body.text.length > MAX_MESSAGE_LENGTH)
      throw new AppError(CHAT_ERRORS.MESSAGE_TOO_LONG);

    const existing = await this.repository.findById(body.id);
    if (existing) return this.resent(existing, thread, sender);

    const flagged =
      sender === MessageSender.STUDENT && containsRiskWords(body.text);
    try {
      const row = await this.repository.create(
        thread,
        {
          id: body.id,
          sender,
          text: this.cipher.encrypt(body.text),
          flagged,
        },
        now,
      );
      await this.alertIfFlagged(row);
      const message = this.toDto(row);
      this.events.emit(
        CHAT_MESSAGE_SAVED,
        new ChatMessageSavedEvent(thread, message),
      );
      return message;
    } catch (error) {
      if (!isUniqueClash(error)) throw error;
      const saved = await this.repository.findById(body.id);
      if (!saved) throw error;
      return this.resent(saved, thread, sender);
    }
  }

  async markRead(
    thread: Thread,
    reader: MessageSender,
    body: ReadUpTo,
    now = new Date(),
  ): Promise<void> {
    const upTo = await this.repository.findInThread(thread, body.upTo);
    if (!upTo) throw new AppError(CHAT_ERRORS.MESSAGE_NOT_FOUND);
    const { count } = await this.repository.markRead(
      thread,
      OTHER[reader],
      upTo,
      now,
    );
    if (count > 0) {
      this.events.emit(
        CHAT_READ,
        new ChatReadEvent(
          thread,
          reader === MessageSender.STUDENT ? 'student' : 'researcher',
          upTo.id,
          now.toISOString(),
        ),
      );
    }
  }

  private async resent(
    saved: Message,
    thread: Thread,
    sender: MessageSender,
  ): Promise<MessageDto> {
    const same =
      saved.studentId === thread.studentId &&
      saved.researcherId === thread.researcherId &&
      saved.sender === sender;
    if (!same) throw new AppError(CHAT_ERRORS.MESSAGE_ID_TAKEN);
    // Raised again in case the first try failed after saving; the same message never alerts twice.
    await this.alertIfFlagged(saved);
    return this.toDto(saved);
  }

  // The alert says only where to look: the words stay in the encrypted message.
  private async alertIfFlagged(row: Message): Promise<void> {
    if (!row.flagged) return;
    await this.events.emitAsync(
      ALERT_REQUESTED,
      new AlertRequestedEvent(
        row.studentId,
        AlertKind.RISK_WORDS,
        true,
        'Worrying words in a chat message',
        row.id,
        undefined,
        'Open your chat with this student to read it.',
      ),
    );
  }
}
