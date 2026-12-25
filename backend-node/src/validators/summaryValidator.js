import { z } from "zod";

export const summaryCreateSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  content: z.union([z.string().min(1), z.record(z.any())]),
});

export const summaryUpdateSchema = z.object({
  content: z.union([z.string(), z.record(z.any())]).nullable().optional(),
  status: z.string().nullable().optional(),
});

export const summaryIdParamSchema = z.object({
  summaryId: z.coerce.number().int().positive(),
});
