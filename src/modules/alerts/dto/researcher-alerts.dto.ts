import { z } from 'zod';

export const ALERT_KINDS = [
  'question9',
  'epqrWish',
  'riskWords',
  'phq9Rise',
  'severe',
  'inactive',
] as const;
export const ALERT_EVENT_TYPES = [
  'acknowledged',
  'note',
  'contactViewed',
  'escalated',
  'handled',
] as const;
export const ALERT_STATUSES = ['new', 'acknowledged', 'handled'] as const;

export const alertListQuerySchema = z.object({
  status: z.enum(['open', 'handled', 'all']).default('open'),
});
export type AlertListQuery = z.infer<typeof alertListQuerySchema>;

export const alertSchema = z.object({
  id: z.uuid(),
  kind: z.enum(ALERT_KINDS),
  urgent: z.boolean(),
  studentId: z.uuid(),
  studentName: z.string().nullable(),
  title: z.string(),
  quote: z.string().nullable(),
  detail: z.string().nullable(),
  at: z.iso.datetime(),
  /** `new` with no events, `handled` once handled, otherwise `acknowledged`. */
  status: z.enum(ALERT_STATUSES),
});
export type AlertDto = z.infer<typeof alertSchema>;
export const alertListSchema = z.object({ items: z.array(alertSchema) });
export type AlertList = z.infer<typeof alertListSchema>;

export const alertEventSchema = z.object({
  id: z.uuid(),
  type: z.enum(ALERT_EVENT_TYPES),
  text: z.string().nullable(),
  at: z.iso.datetime(),
});
export type AlertEventDto = z.infer<typeof alertEventSchema>;

export const alertDetailSchema = alertSchema.extend({
  events: z.array(alertEventSchema),
});
export type AlertDetail = z.infer<typeof alertDetailSchema>;

export const addAlertEventSchema = z.object({
  type: z.enum(ALERT_EVENT_TYPES),
  text: z.string().trim().max(2000).optional(),
});
export type AddAlertEvent = z.infer<typeof addAlertEventSchema>;

export const alertIdParamsSchema = z.object({ id: z.uuid() });
