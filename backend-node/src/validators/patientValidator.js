import { z } from "zod";

export const patientCreateSchema = z.object({
  name: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 2 && v.length <= 100, {
      message: "Name must be between 2 and 100 characters",
    }),
  age: z.coerce.number().int().min(0).max(150),
  gender: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 1, { message: "Gender is required" }),
  aadhaar: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => /^\d{12}$/.test(v), {
      message: "Aadhaar must contain exactly 12 digits",
    }),
});

export const patientIdParamSchema = z.object({
  patientId: z.coerce.number().int().positive(),
});
