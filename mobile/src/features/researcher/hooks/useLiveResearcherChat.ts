import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { clearTyping, markTyping } from '@/features/chat/store/typingStore';
import type { ServerMessage } from '@/features/chat/types/chat.types';
import { type MessagePages, withMessage, withReadUpTo } from '@/features/chat/utils/messagePages';
import { liveSocket } from '@/lib/live/liveSocket';

import { researcherKeys } from '../api/researcher.service';

export function useLiveResearcherChat() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refreshInbox = () =>
      void queryClient.invalidateQueries({ queryKey: researcherKeys.conversations() });
    const offs = [
      liveSocket.on('ready', () => {
        refreshInbox();
        void queryClient.invalidateQueries({ queryKey: [...researcherKeys.all, 'chat'] });
      }),
      liveSocket.on('message', (data) => {
        const { studentId, message } = data as { studentId: string; message: ServerMessage };
        const key = researcherKeys.thread(studentId);
        if (queryClient.getQueryData(key)) {
          queryClient.setQueryData<MessagePages>(key, (pages) => withMessage(pages, message));
        }
        if (message.from === 'student') clearTyping(studentId);
        refreshInbox();
      }),
      liveSocket.on('read', (data) => {
        const { studentId, reader, upTo, readAt } = data as {
          studentId: string;
          reader: string;
          upTo: string;
          readAt: string;
        };
        const key = researcherKeys.thread(studentId);
        const from = reader === 'student' ? 'researcher' : 'student';
        const next = withReadUpTo(queryClient.getQueryData<MessagePages>(key), from, upTo, readAt);
        if (next === null) void queryClient.invalidateQueries({ queryKey: key });
        else queryClient.setQueryData(key, next);
        if (reader === 'researcher') refreshInbox();
      }),
      liveSocket.on('typing', (data) => {
        const { studentId, from } = data as { studentId: string; from: string };
        if (from === 'student') markTyping(studentId);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [queryClient]);
}
