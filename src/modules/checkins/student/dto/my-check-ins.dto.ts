import { z } from 'zod';

export const myCheckInSchema = z.object({
  id: z.uuid(),
  startsAt: z.iso.datetime(),
  durationMin: z.number().int(),
  note: z.string().nullable(),
});
export type MyCheckIn = z.infer<typeof myCheckInSchema>;
export const myCheckInsSchema = z.object({ items: z.array(myCheckInSchema) });
export type MyCheckIns = z.infer<typeof myCheckInsSchema>;

export const callFeedbackSchema = z.object({
  /** The mood face the student picked, 0 to 4, or null if they skipped it. */
  rating: z.number().int().min(0).max(4).nullable(),
  note: z.string().trim().max(1000).optional(),
  callSeconds: z
    .number()
    .int()
    .min(0)
    .max(4 * 60 * 60),
});
export type CallFeedbackBody = z.infer<typeof callFeedbackSchema>;
