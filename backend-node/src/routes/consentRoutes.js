import { Router } from "express";
import { createConsentController } from "../controllers/consentController.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import { consentCreateSchema } from "../validators/consentValidator.js";
import { sessionIdParamSchema } from "../validators/sessionValidator.js";

export function createConsentRouter({ prisma }) {
  const router = Router();
  const controller = createConsentController({ prisma });

  router.post(
    "/",
    validateBody(consentCreateSchema),
    controller.createConsent
  );

  router.get(
    "/session/:sessionId",
    validateParams(sessionIdParamSchema),
    controller.getConsentBySession
  );

  router.put(
    "/session/:sessionId/revoke",
    validateParams(sessionIdParamSchema),
    controller.revokeConsent
  );

  return router;
}
