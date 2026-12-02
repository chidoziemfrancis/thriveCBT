import type { InfiniteData } from '@tanstack/react-query';

import type { Message } from '../chatLogic';
import type { OutboxMessage } from '../store/outbox';
import type { MessagePage, ServerMessage } from '../types/chat.types';

// Newest page first; each page oldest first.
export type MessagePages = InfiniteData<MessagePage, string | undefined>;

export function toMessage(message: ServerMessage): Message {
  return {
    id: message.id,
    from: message.from,
    text: message.text,
    sentAt: message.sentAt,
    status: message.readAt ? 'read' : 'sent',
    ...(message.flagged ? { flagged: true } : {}),
  };
}

function fromOutbox(message: OutboxMessage, from: Message['from']): Message {
  return {
    id: message.id,
    from,
    text: message.text,
    sentAt: message.createdAt,
    status: message.failed ? 'failed' : 'sending',
    ...(message.failed ? { error: message.failed } : {}),
  };
}

/** Saved messages oldest first, then this phone's unsent ones in the order they were typed. */
export function allMessages(
  data: MessagePages | undefined,
  unsent: OutboxMessage[] = [],
  from: Message['from'] = 'student'
): Message[] {
  const seen = new Set<string>();
  const messages: Message[] = [];
  for (const page of [...(data?.pages ?? [])].reverse()) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      messages.push(toMessage(item));
    }
  }
  messages.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  for (const message of unsent) {
    if (!seen.has(message.id)) messages.push(fromOutbox(message, from));
  }
  return messages;
}

export function withMessage(data: MessagePages | undefined, message: ServerMessage): MessagePages {
  const pages = data?.pages.length ? data.pages : [{ items: [], hasMore: false }];
  const [newest, ...older] = pages;
  return {
    pages: [
      { ...newest, items: [...newest.items.filter((m) => m.id !== message.id), message] },
      ...older,
    ],
    pageParams: data?.pageParams.length ? data.pageParams : [undefined],
  };
}

export function newestUnread(messages: Message[], from: Message['from']): Message | undefined {
  return [...messages].reverse().find((m) => m.from === from && m.status !== 'read');
}

/** Null when `upTo` isn't loaded, so the caller can refetch instead. */
export function withReadUpTo(
  data: MessagePages | undefined,
  from: Message['from'],
  upTo: string,
  readAt: string
): MessagePages | undefined | null {
  const target = data?.pages.flatMap((p) => p.items).find((m) => m.id === upTo);
  if (!data || !target) return null;
  return {
    ...data,
    pages: data.pages.map((p) => ({
      ...p,
      items: p.items.map((m) =>
        m.from === from && !m.readAt && m.sentAt <= target.sentAt ? { ...m, readAt } : m
      ),
    })),
  };
}
