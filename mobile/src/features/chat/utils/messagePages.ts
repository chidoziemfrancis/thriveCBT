import type { InfiniteData } from '@tanstack/react-query';

import type { Message } from '../chatLogic';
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

export function allMessages(
  data: MessagePages | undefined,
  pending: Set<string> = new Set()
): Message[] {
  if (!data) return [];
  const seen = new Set<string>();
  const messages: Message[] = [];
  for (const page of [...data.pages].reverse()) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const message = toMessage(item);
      messages.push(pending.has(item.id) ? { ...message, status: 'sending' } : message);
    }
  }
  return messages.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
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

export function withoutMessage(
  data: MessagePages | undefined,
  id: string
): MessagePages | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((p) => ({ ...p, items: p.items.filter((m) => m.id !== id) })),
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
