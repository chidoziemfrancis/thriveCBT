import type { MessageDto } from '../modules/chat/dto/message.dto.js';

export const CHAT_MESSAGE_SAVED = 'chat.message.saved';
export const CHAT_READ = 'chat.read';

type Thread = { studentId: string; researcherId: string };

export class ChatMessageSavedEvent {
  constructor(
    readonly thread: Thread,
    readonly message: MessageDto,
  ) {}
}

export class ChatReadEvent {
  constructor(
    readonly thread: Thread,
    readonly reader: 'student' | 'researcher',
    readonly upTo: string,
    readonly readAt: string,
  ) {}
}
