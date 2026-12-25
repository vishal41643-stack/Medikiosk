import { z } from "zod";

export const doctorCreateSchema = z.object({
  name: z.string().trim().min(1, "Doctor name is required").max(150),
  password: z.string().min(8, "Password must be at least 8 characters"),
  specialization: z.string().max(150).nullable().optional(),
  department: z.string().max(100).nullable().optional(),
});

export const doctorUpdateSchema = z.object({
  name: z.string().trim().min(1).max(150),
  password: z.string().min(8).optional(),
  specialization: z.string().max(150).nullable().optional(),
  department: z.string().max(100).nullable().optional(),
});

export const doctorIdParamSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
});

export const doctorReviewParamSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
  sessionId: z.coerce.number().int().positive(),
});
