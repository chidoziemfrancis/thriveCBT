import { z } from 'zod';

import { isTimeZone } from '../../../../shared/time/local-time.js';

const DAY_MINUTES = 24 * 60;

/** The study runs in Nigeria. */
export const DEFAULT_TIME_ZONE = 'Africa/Lagos';

/** One weekday's hours, in minutes from midnight. */
export const dayHoursSchema = z
  .object({
    on: z.boolean(),
    start: z.number().int().min(0).max(DAY_MINUTES),
    end: z.number().int().min(0).max(DAY_MINUTES),
  })
  .refine((day) => !day.on || day.end > day.start, 'End must be after start');

export const researcherSettingsSchema = z.object({
  /** Seven entries, index 0 (Sunday) to 6 (Saturday), as the app counts days. */
  hours: z.array(dayHoursSchema).length(7),
  notify: z.object({ messages: z.boolean(), calls: z.boolean() }),
  /** Where the hours are, e.g. Africa/Lagos, so bookings can be checked against them. */
  timeZone: z
    .string()
    .refine(isTimeZone, 'Unknown time zone')
    .default(DEFAULT_TIME_ZONE),
});
export type ResearcherSettingsDto = z.output<typeof researcherSettingsSchema>;

/** Weekdays 9:00 to 17:00, the same defaults as the app. */
export const DEFAULT_HOURS: ResearcherSettingsDto['hours'] = [
  0, 1, 2, 3, 4, 5, 6,
].map((day) => ({
  on: day >= 1 && day <= 5,
  start: 9 * 60,
  end: 17 * 60,
}));
