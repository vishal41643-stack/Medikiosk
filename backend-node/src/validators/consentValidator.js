import { z } from "zod";

export const consentCreateSchema = z.object({
  session_id: z.coerce.number().int().positive(),
  capture_consent: z.boolean(),
  sharing_consent: z.boolean(),
  language: z.string().max(16).nullable().optional(),
});
