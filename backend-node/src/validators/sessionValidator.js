import { z } from "zod";

export const sessionCreateSchema = z.object({
  patient_id: z.coerce.number().int().positive(),
  doctor_id: z.coerce.number().int().positive().nullable().optional(),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.coerce.number().int().positive(),
});

export const assignDoctorQuerySchema = z.object({
  mode: z.string().optional().default(""),
});
