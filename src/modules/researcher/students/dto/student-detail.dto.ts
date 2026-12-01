import { z } from 'zod';

import { plannedActivitySchema } from '../../../activities/dto/planned-activity.dto.js';
import { PHQ9_BANDS } from '../../../assessments/phq9/dto/phq9.dto.js';
import { positiveEntrySchema } from '../../../beliefs/dto/positive-entry.dto.js';
import { stressEntrySchema } from '../../../coping/stress-log/dto/stress-entry.dto.js';
import { toolUseSchema } from '../../../coping/toolkit/dto/toolkit.dto.js';
import { moodSchema } from '../../../mood/dto/mood.dto.js';
import { sessionSchema } from '../../../sessions/dto/session.dto.js';
import { thoughtRecordSchema } from '../../../thoughts/dto/thought-record.dto.js';
import { wellPlanContentSchema } from '../../../wellbeing/well-plan/dto/well-plan.dto.js';

const phq9Score = z.object({
  score: z.number().int().min(0).max(27),
  band: z.enum(PHQ9_BANDS),
  takenAt: z.iso.datetime(),
});

export const studentSummarySchema = z.object({
  id: z.uuid(),
  name: z.string().nullable(),
  studyWeek: z.number().int().min(1).max(8),
  /** The first consent, when the study started; null before consent. */
  startedAt: z.iso.datetime().nullable(),
  assignedAt: z.iso.datetime(),
  method: z.enum(['invite', 'random']),
  lastActiveAt: z.iso.datetime().nullable(),
  sessionsDone: z.number().int().min(0).max(8),
  phq9: z.object({
    baseline: phq9Score.nullable(),
    final: phq9Score.nullable(),
    /** Final minus baseline; negative means better. */
    change: z.number().int().nullable(),
  }),
});
export type StudentSummary = z.infer<typeof studentSummarySchema>;

const phq9WithAnswers = phq9Score.extend({
  answers: z.array(z.number().int().min(0).max(3)).length(9),
});
export const studentPhq9Schema = z.object({
  baseline: phq9WithAnswers.nullable(),
  final: phq9WithAnswers.nullable(),
});
export type StudentPhq9 = z.infer<typeof studentPhq9Schema>;

export const studentEpqrSchema = z.object({
  answers: z.array(z.boolean()).length(100),
  scores: z.object({
    P: z.number().int(),
    E: z.number().int(),
    N: z.number().int(),
    L: z.number().int(),
  }),
  /** Yes to question 76, "Have you ever wished that you were dead?" */
  wishedDead: z.boolean(),
  takenAt: z.iso.datetime(),
});
export type StudentEpqr = z.infer<typeof studentEpqrSchema>;

export const items = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item) });

export const studentMoodsSchema = items(moodSchema);
export const studentSessionsSchema = items(sessionSchema);
export const studentThoughtRecordsSchema = items(thoughtRecordSchema);
export const studentActivitiesSchema = items(plannedActivitySchema);
export const studentPositiveEntriesSchema = items(positiveEntrySchema);

export const studentCopingSchema = z.object({
  toolkit: z.array(z.string()),
  toolUses: z.array(toolUseSchema),
  stressEntries: z.array(stressEntrySchema),
  /** How many of the crisis plan's six parts are filled in; the plan itself stays on the phone. */
  crisisPlanParts: z.number().int().min(0).max(6),
});
export type StudentCoping = z.infer<typeof studentCopingSchema>;

export const studentWellPlanSchema = z.object({
  plan: wellPlanContentSchema.nullable(),
});
export type StudentWellPlan = z.infer<typeof studentWellPlanSchema>;

export const studentIdParamsSchema = z.object({ id: z.uuid() });

export const studentEmergencyContactSchema = z.object({
  name: z.string(),
  relationship: z.string(),
  phone: z.string(),
});
export type StudentEmergencyContact = z.infer<
  typeof studentEmergencyContactSchema
>;
