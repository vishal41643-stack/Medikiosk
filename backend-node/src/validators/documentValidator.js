import { z } from "zod";

export const documentIdParamSchema = z.object({
  documentId: z.coerce.number().int().positive(),
});

export const documentUploadFieldsSchema = z.object({
  patient_id: z.coerce.number().int().positive(),
  session_id: z.coerce.number().int().positive(),
  document_type: z.string().min(1),
});
