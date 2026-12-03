import { useEffect, useMemo, useRef } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';
import { useLiveConnected } from '@/lib/live/liveSocket';
import { useSessionStore } from '@/stores/session.store';

import { discardFromPhone, retryFromPhone, sendFromPhone } from '../api/outboxSender';
import type { Message, Sender } from '../chatLogic';
import { useOutbox } from '../store/outbox';
import type { MessagePage } from '../types/chat.types';
import { allMessages, type MessagePages, newestUnread } from '../utils/messagePages';

// Polling is the fallback when the live socket is down.
export const LIVE_POLL_MS = 5_000;
export const BACKGROUND_POLL_MS = 60_000;

type Key = readonly unknown[];

export function useThread({
  queryKey,
  fetchPage,
  enabled = true,
  live = false,
  from,
}: {
  queryKey: Key;
  fetchPage: (before?: string) => Promise<MessagePage>;
  /** A function is checked each time, for things that can change outside React. */
  enabled?: boolean | (() => boolean);
  live?: boolean;
  /** Whose phone this is; their unsent messages show at the bottom. */
  from: Sender;
}) {
  const connected = useLiveConnected();
  const query = useInfiniteQuery<MessagePage, ApiError, MessagePages, Key, string | undefined>({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined,
    getNextPageParam: (page) => (page.hasMore ? page.items[0]?.id : undefined),
    enabled,
    refetchInterval: live && !connected ? LIVE_POLL_MS : BACKGROUND_POLL_MS,
  });
  const owner = useSessionStore((s) => (s.status === 'signedIn' ? (s.user?.id ?? null) : null));
  const unsent = useOutbox(owner, queryKey);
  const messages = useMemo(() => allMessages(query.data, unsent, from), [query.data, unsent, from]);
  return {
    messages,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    hasOlder: query.hasNextPage,
    loadingOlder: query.isFetchingNextPage,
    loadOlder: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
  };
}

/** Messages wait on the phone until the server has them, so bad signal never loses one. */
export function useSendInThread({
  queryKey,
  path,
  refresh,
}: {
  queryKey: Key;
  path: string;
  refresh?: Key[];
}) {
  return {
    sendText: (text: string) => sendFromPhone({ path, queryKey, refresh, text: text.trim() }),
    retry: retryFromPhone,
    discard: discardFromPhone,
  };
}

export function useReadInThread({
  messages,
  otherSide,
  active,
  read,
  onRead,
}: {
  messages: Message[];
  otherSide: Sender;
  active: boolean;
  read: (upTo: string) => Promise<void>;
  onRead: () => void;
}) {
  const asked = useRef<string | null>(null);
  const upTo = active ? newestUnread(messages, otherSide)?.id : undefined;
  useEffect(() => {
    if (!upTo || asked.current === upTo) return;
    asked.current = upTo;
    read(upTo).then(onRead, () => {
      asked.current = null;
    });
  }, [upTo, read, onRead]);
}
