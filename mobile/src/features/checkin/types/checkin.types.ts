import type { BodyOf, ResponseOf } from '@/types/api-helpers';

export type MyCheckIn = ResponseOf<'/v1/me/check-ins', 'get'>['items'][number];
export type CallFeedbackBody = BodyOf<'/v1/me/check-ins/{id}/feedback', 'post'>;
export type CallJoin = ResponseOf<'/v1/me/check-ins/{id}/join', 'post'>;
