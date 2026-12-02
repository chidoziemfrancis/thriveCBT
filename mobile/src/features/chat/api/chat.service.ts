import { api } from '@/lib/axios';

import type { MessagePage, SendMessageBody, ServerMessage } from '../types/chat.types';

export const chatKeys = {
  mine: () => ['me', 'messages'] as const,
};

export const chatService = {
  list: (before?: string) =>
    api.get<MessagePage>('/me/messages', { params: before ? { before } : {} }).then((r) => r.data),
  send: (body: SendMessageBody) =>
    api.post<ServerMessage>('/me/messages', body).then((r) => r.data),
  read: (upTo: string) => api.post('/me/messages/read', { upTo }).then(() => undefined),
};
