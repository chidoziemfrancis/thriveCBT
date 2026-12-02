import { z } from 'zod';

const duration = z.number().int().min(15).max(90);
const note = z.string().trim().max(300);

export const bookCheckInSchema = z.object({
  studentId: z.uuid(),
  startsAt: z.iso.datetime(),
  durationMin: duration.default(30),
  note: note.optional(),
  /** Repeat at the same time each week for the rest of the student's 8 weeks. */
  weekly: z.boolean().default(false),
});
export type BookCheckIn = z.infer<typeof bookCheckInSchema>;

export const moveCheckInSchema = z
  .object({ startsAt: z.iso.datetime(), note: note.nullable() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Send at least one field');
export type MoveCheckIn = z.infer<typeof moveCheckInSchema>;

export const checkInSchema = z.object({
  id: z.uuid(),
  studentId: z.uuid(),
  studentName: z.string().nullable(),
  startsAt: z.iso.datetime(),
  durationMin: z.number().int(),
  note: z.string().nullable(),
  weekly: z.boolean(),
  /** Whether the researcher has written up the call yet. */
  noted: z.boolean(),
});
export type CheckInDto = z.infer<typeof checkInSchema>;

export const bookingResultSchema = z.object({ items: z.array(checkInSchema) });
export type BookingResult = z.infer<typeof bookingResultSchema>;

export const checkInRangeSchema = z.object({
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});
export type CheckInRange = z.infer<typeof checkInRangeSchema>;

export const callNoteSchema = z.object({
  attended: z.boolean(),
  minutes: z.number().int().min(0).max(180),
  outcome: z.enum(['good', 'concerns']).optional(),
  note: z.string().trim().max(2000).optional(),
});
export type CallNoteBody = z.infer<typeof callNoteSchema>;

export const pastCallSchema = z.object({
  id: z.uuid(),
  startsAt: z.iso.datetime(),
  durationMin: z.number().int(),
  /** Null until the researcher writes up the call. */
  attended: z.boolean().nullable(),
  minutes: z.number().int().nullable(),
  feedback: z
    .object({
      rating: z.number().int().nullable(),
      note: z.string().nullable(),
    })
    .nullable(),
  researcherNote: z
    .object({
      outcome: z.enum(['good', 'concerns']).nullable(),
      text: z.string().nullable(),
    })
    .nullable(),
});
export type PastCallDto = z.infer<typeof pastCallSchema>;
export const pastCallsSchema = z.object({ items: z.array(pastCallSchema) });
export type PastCalls = z.infer<typeof pastCallsSchema>;

export const checkInIdParamsSchema = z.object({ id: z.uuid() });
