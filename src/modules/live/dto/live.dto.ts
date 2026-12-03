import { z } from 'zod';

export const typingSchema = z.object({ studentId: z.uuid().optional() });
