import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  BACKGROUND_POLL_MS,
  LIVE_POLL_MS,
  useReadInThread,
  useSendInThread,
  useThread,
} from '@/features/chat/hooks/useThread';
import type { Message } from '@/features/chat/chatLogic';
import type { ApiError } from '@/lib/api-error';

import { researcherKeys, researcherService } from '../api/researcher.service';
import type { Conversation } from '../types/researcher.types';

export function useConversations({ live = false }: { live?: boolean } = {}) {
  return useQuery<Conversation[], ApiError>({
    queryKey: researcherKeys.conversations(),
    queryFn: researcherService.listConversations,
    refetchInterval: live ? LIVE_POLL_MS : BACKGROUND_POLL_MS,
  });
}

export function useStudentThread(studentId: string, live: boolean) {
  const queryKey = researcherKeys.thread(studentId);
  const send = useSendInThread({
    queryKey,
    path: researcherService.messagesPath(studentId),
    refresh: [researcherKeys.conversations()],
  });
  const thread = useThread({
    queryKey,
    fetchPage: (before) => researcherService.getMessages(studentId, before),
    enabled: Boolean(studentId),
    live,
    from: 'researcher',
  });
  return { ...thread, send };
}

export function useReadStudentThread(studentId: string, messages: Message[], active: boolean) {
  const queryClient = useQueryClient();
  const read = useCallback(
    (upTo: string) => researcherService.readConversation(studentId, upTo),
    [studentId]
  );
  const onRead = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: researcherKeys.thread(studentId) });
    void queryClient.invalidateQueries({ queryKey: researcherKeys.conversations() });
  }, [queryClient, studentId]);
  useReadInThread({ messages, otherSide: 'student', active, read, onRead });
}

export function useSetFollowUp() {
  const queryClient = useQueryClient();
  const key = researcherKeys.conversations();
  return useMutation<
    void,
    ApiError,
    { studentId: string; followUp: boolean },
    Conversation[] | undefined
  >({
    mutationFn: ({ studentId, followUp }) => researcherService.setFollowUp(studentId, followUp),
    onMutate: async ({ studentId, followUp }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Conversation[]>(key);
      queryClient.setQueryData<Conversation[]>(key, (list) =>
        list?.map((c) => (c.studentId === studentId ? { ...c, followUp } : c))
      );
      return previous;
    },
    onError: (_error, _vars, previous) => {
      if (previous) queryClient.setQueryData(key, previous);
    },
  });
}
