import { Router } from "express";
import multer from "multer";
import {
  createDocumentController,
  MAX_DOCUMENT_FILE_SIZE,
} from "../controllers/documentController.js";
import { requireAdmin } from "../middleware/auth.js";
import { aiRateLimiter } from "../middleware/rateLimit.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  documentIdParamSchema,
  documentUploadFieldsSchema,
} from "../validators/documentValidator.js";
import { sessionIdParamSchema } from "../validators/sessionValidator.js";

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_FILE_SIZE,
  },
});

export function createDocumentRouter({ prisma, aiGateway, storageService }) {
  const router = Router();
  const controller = createDocumentController({
    prisma,
    aiGateway,
    storageService,
  });

  router.post(
    "/",
    documentUpload.single("file"),
    validateBody(documentUploadFieldsSchema),
    controller.uploadDocument
  );

  router.post(
    "/:documentId/process",
    aiRateLimiter,
    validateParams(documentIdParamSchema),
    controller.processDocument
  );

  router.get(
    "/:documentId/extracted",
    validateParams(documentIdParamSchema),
    controller.getExtractedData
  );

  router.get(
    "/session/:sessionId/timeline",
    validateParams(sessionIdParamSchema),
    controller.getSessionTimeline
  );

  router.get("/", requireAdmin(prisma), controller.listDocuments);

  router.get(
    "/:documentId/file",
    validateParams(documentIdParamSchema),
    controller.getDocumentFile
  );

  router.get(
    "/:documentId",
    validateParams(documentIdParamSchema),
    controller.getDocument
  );

  router.delete(
    "/:documentId",
    requireAdmin(prisma),
    validateParams(documentIdParamSchema),
    controller.deleteDocument
  );

  return router;
}
