import { z } from "zod";

export const responseCreateSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  question: z.string().min(1),
  answer: z.string().min(1),
  input_type: z.string().min(1).max(32),
  language: z.string().max(16).nullable().optional(),
});

export const responseIdParamSchema = z.object({
  responseId: z.coerce.number().int().positive(),
});
