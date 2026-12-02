import * as Crypto from 'expo-crypto';
import { useEffect, useMemo, useRef } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQueryClient,
} from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';
import { useLiveConnected } from '@/lib/live/liveSocket';

import type { Message, Sender } from '../chatLogic';
import type { MessagePage, SendMessageBody, ServerMessage } from '../types/chat.types';
import {
  allMessages,
  type MessagePages,
  newestUnread,
  withMessage,
  withoutMessage,
} from '../utils/messagePages';

// Polling is the fallback when the live socket is down.
export const LIVE_POLL_MS = 5_000;
export const BACKGROUND_POLL_MS = 60_000;

type Key = readonly unknown[];

export function useThread({
  queryKey,
  fetchPage,
  enabled = true,
  live = false,
  pending = new Set(),
}: {
  queryKey: Key;
  fetchPage: (before?: string) => Promise<MessagePage>;
  enabled?: boolean;
  live?: boolean;
  pending?: Set<string>;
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
  const pendingKey = [...pending].sort().join(',');
  const messages = useMemo(
    () => allMessages(query.data, new Set(pendingKey ? pendingKey.split(',') : [])),
    [query.data, pendingKey]
  );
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

// Shows the message at once; removes it if the server refuses.
export function useSendInThread({
  queryKey,
  send,
  from,
}: {
  queryKey: Key;
  send: (body: SendMessageBody) => Promise<ServerMessage>;
  from: Sender;
}) {
  const queryClient = useQueryClient();
  const mutationKey = [...queryKey, 'send'];
  const mutation = useMutation<ServerMessage, ApiError, SendMessageBody>({
    mutationKey,
    mutationFn: send,
    onMutate: async ({ id, text }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MessagePages>(queryKey, (data) =>
        withMessage(data, {
          id,
          from,
          text,
          sentAt: new Date().toISOString(),
          readAt: null,
          flagged: false,
        })
      );
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<MessagePages>(queryKey, (data) => withMessage(data, saved));
    },
    onError: (_error, { id }) => {
      queryClient.setQueryData<MessagePages>(queryKey, (data) => withoutMessage(data, id));
    },
  });
  const pending = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: (m) => (m.state.variables as SendMessageBody | undefined)?.id,
  });
  return {
    ...mutation,
    pending: new Set(pending.filter((id): id is string => Boolean(id))),
    sendText: (
      text: string,
      options?: { onSuccess?: (saved: ServerMessage) => void; onError?: (error: ApiError) => void }
    ) => mutation.mutate({ id: Crypto.randomUUID(), text: text.trim() }, options),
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
