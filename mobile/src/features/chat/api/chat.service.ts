import { api } from '@/lib/axios';

import type { MessagePage } from '../types/chat.types';

export const chatKeys = {
  mine: () => ['me', 'messages'] as const,
};

export const chatService = {
  list: (before?: string) =>
    api.get<MessagePage>('/me/messages', { params: before ? { before } : {} }).then((r) => r.data),
  messagesPath: '/me/messages',
  read: (upTo: string) => api.post('/me/messages/read', { upTo }).then(() => undefined),
};
