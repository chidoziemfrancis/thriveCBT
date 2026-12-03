import { z } from 'zod';

export const MAX_MESSAGE_LENGTH = 2000;
export const PAGE_SIZE = 50;

export const messageSchema = z.object({
  id: z.uuid(),
  from: z.enum(['student', 'researcher']),
  text: z.string(),
  sentAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  flagged: z.boolean(),
});
export type MessageDto = z.infer<typeof messageSchema>;

export const messagePageSchema = z.object({
  /** Oldest first, up to 50. */
  items: z.array(messageSchema),
  /** Whether there are older messages; ask again with `before` set to the first id. */
  hasMore: z.boolean(),
});
export type MessagePage = z.infer<typeof messagePageSchema>;

export const messagePageQuerySchema = z.object({ before: z.uuid().optional() });
export type MessagePageQuery = z.infer<typeof messagePageQuerySchema>;

export const sendMessageSchema = z.object({
  /** Made on the phone, so sending again never makes a second copy. */
  id: z.uuid(),
  text: z.string().trim().min(1),
});
export type SendMessage = z.infer<typeof sendMessageSchema>;

export const readUpToSchema = z.object({
  /** The newest message the reader has seen; it and everything before it count as read. */
  upTo: z.uuid(),
});
export type ReadUpTo = z.infer<typeof readUpToSchema>;

export const conversationSchema = z.object({
  studentId: z.uuid(),
  studentName: z.string().nullable(),
  lastMessage: messageSchema.nullable(),
  /** The student's messages the researcher hasn't read. */
  unread: z.number().int(),
  /** An unread message of theirs has risk words. */
  flagged: z.boolean(),
  followUp: z.boolean(),
});
export type ConversationDto = z.infer<typeof conversationSchema>;
export const conversationsSchema = z.object({
  items: z.array(conversationSchema),
});
export type Conversations = z.infer<typeof conversationsSchema>;

export const followUpSchema = z.object({ followUp: z.boolean() });
export type FollowUpBody = z.infer<typeof followUpSchema>;

export const studentIdParamsSchema = z.object({ studentId: z.uuid() });
