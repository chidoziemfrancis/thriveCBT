import { z } from 'zod';

import { isTimeZone } from '../../../shared/time/local-time.js';

const expoToken = z
  .string()
  .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'must be an Expo push token');

export const registerPushTokenSchema = z.object({
  token: expoToken,
  platform: z.enum(['ios', 'android']),
  timeZone: z
    .string()
    .refine(isTimeZone, 'must be a time zone like Africa/Lagos')
    .optional(),
});
export type RegisterPushToken = z.infer<typeof registerPushTokenSchema>;

export const pushTokenParamsSchema = z.object({ token: expoToken });
