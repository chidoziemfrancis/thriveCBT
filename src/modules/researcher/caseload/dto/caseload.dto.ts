import { z } from 'zod';

export const caseloadStudentSchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  studyWeek: z.number().int().min(1).max(8),
  assignedAt: z.iso.datetime(),
  /** The last time the student opened the app or saved anything; null if never. */
  lastActiveAt: z.iso.datetime().nullable(),
  /**
   * Moods from the last 7 days with their times; the app groups them by the student's own days,
   * since the server doesn't know their time zone.
   */
  moodsThisWeek: z.array(
    z.object({ mood: z.number().int().min(0).max(4), at: z.iso.datetime() }),
  ),
  openAlerts: z.object({ total: z.number().int(), urgent: z.number().int() }),
  /** Sessions finished, out of 8. */
  completed: z.number().int().min(0).max(8),
});
export type CaseloadStudent = z.infer<typeof caseloadStudentSchema>;

export const caseloadSchema = z.object({
  items: z.array(caseloadStudentSchema),
});
export type Caseload = z.infer<typeof caseloadSchema>;
