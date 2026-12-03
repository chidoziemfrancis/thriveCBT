import type { BodyOf, ResponseOf } from '@/types/api-helpers';

export type MessagePage = ResponseOf<'/v1/me/messages', 'get'>;
export type ServerMessage = MessagePage['items'][number];
export type SendMessageBody = BodyOf<'/v1/me/messages', 'post'>;
