import { z } from 'zod';

export const researcherProfileSchema = z.object({
  name: z.string(),
  title: z.string().nullable(),
  bio: z.string().nullable(),
  photoUrl: z.string().nullable(),
  capacity: z.number().int(),
  accepting: z.boolean(),
  inviteCode: z.string(),
});
export type ResearcherProfileDto = z.infer<typeof researcherProfileSchema>;

// Capacity is set by the study lead, and the invite code never changes, so neither is here.
export const updateResearcherProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    title: z.string().trim().max(80).nullable(),
    bio: z.string().trim().max(600).nullable(),
    accepting: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Send at least one field');
export type UpdateResearcherProfile = z.infer<
  typeof updateResearcherProfileSchema
>;
