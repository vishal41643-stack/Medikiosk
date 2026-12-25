import { z } from "zod";

export const conversationStartSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  complaint: z.string(),
  language: z.string().default("en"),
  mode: z.string().default("allopathy"),
});

export const conversationAnswerSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  field_id: z.string().min(1),
  answer: z.any(),
  question_id: z.string().nullable().optional(),
  input_type: z.string().default("touch"),
});
