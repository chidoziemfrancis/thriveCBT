import { api } from '@/lib/axios';

import type { CallFeedbackBody, CallJoin, MyCheckIn } from '../types/checkin.types';

export const checkInKeys = {
  mine: () => ['me', 'check-ins'] as const,
};

export const checkInsService = {
  /** Calls the researcher has booked that haven't ended yet, soonest first. */
  list: () => api.get<{ items: MyCheckIn[] }>('/me/check-ins').then((r) => r.data.items),
  sendFeedback: (id: string, body: CallFeedbackBody) =>
    api.post(`/me/check-ins/${encodeURIComponent(id)}/feedback`, body).then(() => undefined),
  join: (id: string) =>
    api.post<CallJoin>(`/me/check-ins/${encodeURIComponent(id)}/join`).then((r) => r.data),
};
