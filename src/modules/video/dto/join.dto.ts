import { z } from 'zod';

export const callJoinSchema = z.object({
  roomUrl: z.url(),
  /** Lets this person into this room only, until `expiresAt`. */
  token: z.string(),
  expiresAt: z.iso.datetime(),
});
export type CallJoin = z.infer<typeof callJoinSchema>;
