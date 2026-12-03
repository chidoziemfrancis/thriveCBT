import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { liveSocket } from '@/lib/live/liveSocket';

import { chatKeys } from '../api/chat.service';
import { clearTyping, markTyping } from '../store/typingStore';
import type { ServerMessage } from '../types/chat.types';
import { type MessagePages, withMessage, withReadUpTo } from '../utils/messagePages';

export const RESEARCHER_TYPING = 'researcher';

export function useLiveStudentChat() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const key = chatKeys.mine();
    const offs = [
      // Catches up on anything missed while the socket was down.
      liveSocket.on('ready', () => void queryClient.invalidateQueries({ queryKey: key })),
      liveSocket.on('message', (data) => {
        const { message } = data as { message: ServerMessage };
        queryClient.setQueryData<MessagePages>(key, (pages) => withMessage(pages, message));
        if (message.from === 'researcher') clearTyping(RESEARCHER_TYPING);
      }),
      liveSocket.on('read', (data) => {
        const { reader, upTo, readAt } = data as { reader: string; upTo: string; readAt: string };
        const from = reader === 'researcher' ? 'student' : 'researcher';
        const next = withReadUpTo(queryClient.getQueryData<MessagePages>(key), from, upTo, readAt);
        if (next === null) void queryClient.invalidateQueries({ queryKey: key });
        else queryClient.setQueryData(key, next);
      }),
      liveSocket.on('typing', (data) => {
        if ((data as { from: string }).from === 'researcher') markTyping(RESEARCHER_TYPING);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}
