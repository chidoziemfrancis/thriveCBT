import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getMyResearcher } from '@/features/assignment';

import { chatKeys, chatService } from '../api/chat.service';
import { useReadInThread, useSendInThread, useThread } from './useThread';

export function useChat({ live = false }: { live?: boolean } = {}) {
  const hasResearcher = Boolean(getMyResearcher());
  const queryKey = chatKeys.mine();
  const send = useSendInThread({ queryKey, send: chatService.send, from: 'student' });
  const thread = useThread({
    queryKey,
    fetchPage: chatService.list,
    enabled: hasResearcher,
    live,
    pending: send.pending,
  });
  const unread = thread.messages.filter(
    (m) => m.from === 'researcher' && m.status !== 'read'
  ).length;
  return { ...thread, unread, send };
}

export function useReadChat(messages: ReturnType<typeof useChat>['messages'], active: boolean) {
  const queryClient = useQueryClient();
  const onRead = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: chatKeys.mine() }),
    [queryClient]
  );
  useReadInThread({ messages, otherSide: 'researcher', active, read: chatService.read, onRead });
}
