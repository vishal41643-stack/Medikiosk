import { z } from "zod";

export const ttsRequestSchema = z.object({
  text: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length >= 1, {
      message: "text must not be empty or whitespace-only",
    }),
  language_code: z.enum(["hi-IN", "en-IN", "mr-IN", "bn-IN"]),
  voice: z.string().nullable().optional(),
  gender: z.enum(["male", "female"]).nullable().optional(),
  output_format: z.enum(["mp3"]).default("mp3"),
});

export const asrTranscribeQuerySchema = z.object({
  session_id: z.coerce.number().int().positive().optional(),
});
