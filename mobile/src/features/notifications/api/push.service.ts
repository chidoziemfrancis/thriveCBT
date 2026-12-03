import { api } from '@/lib/axios';
import type { BodyOf } from '@/types/api-helpers';

export type RegisterPushBody = BodyOf<'/v1/me/push-tokens', 'put'>;

export const pushService = {
  register: (body: RegisterPushBody) => api.put('/me/push-tokens', body).then(() => undefined),
  remove: (token: string) =>
    api.delete(`/me/push-tokens/${encodeURIComponent(token)}`).then(() => undefined),
};
