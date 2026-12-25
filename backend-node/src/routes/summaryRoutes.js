import { Router } from "express";
import { createSummaryController } from "../controllers/summaryController.js";
import { requireAdmin, requirePhysician } from "../middleware/auth.js";
import { aiRateLimiter } from "../middleware/rateLimit.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { sessionIdParamSchema } from "../validators/sessionValidator.js";
import {
  summaryCreateSchema,
  summaryIdParamSchema,
  summaryUpdateSchema,
} from "../validators/summaryValidator.js";

export function createSummaryRouter({ prisma, aiGateway }) {
  const router = Router();
  const controller = createSummaryController({ prisma, aiGateway });

  router.post(
    "/session/:sessionId/generate",
    aiRateLimiter,
    validateParams(sessionIdParamSchema),
    controller.generateSessionSummary
  );

  router.post(
    "/",
    validateBody(summaryCreateSchema),
    controller.createSummary
  );

  router.get("/", requireAdmin(prisma), controller.listSummaries);

  router.get(
    "/:summaryId",
    validateParams(summaryIdParamSchema),
    controller.getSummary
  );

  router.put(
    "/:summaryId",
    requirePhysician(prisma),
    validateParams(summaryIdParamSchema),
    validateBody(summaryUpdateSchema),
    controller.updateSummary
  );

  router.delete(
    "/:summaryId",
    requireAdmin(prisma),
    validateParams(summaryIdParamSchema),
    controller.deleteSummary
  );

  return router;
}
