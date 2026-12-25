import { Router } from "express";
import { createResponseController } from "../controllers/responseController.js";
import { requireAdmin, requirePhysician } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  responseCreateSchema,
  responseIdParamSchema,
} from "../validators/responseValidator.js";

export function createResponseRouter({ prisma }) {
  const router = Router();
  const controller = createResponseController({ prisma });

  router.post(
    "/",
    validateBody(responseCreateSchema),
    controller.createResponse
  );

  router.get("/", requireAdmin(prisma), controller.listResponses);

  router.get(
    "/:responseId",
    requirePhysician(prisma),
    validateParams(responseIdParamSchema),
    controller.getResponse
  );

  router.put(
    "/:responseId",
    requirePhysician(prisma),
    validateParams(responseIdParamSchema),
    validateBody(responseCreateSchema),
    controller.updateResponse
  );

  router.delete(
    "/:responseId",
    requireAdmin(prisma),
    validateParams(responseIdParamSchema),
    controller.deleteResponse
  );

  return router;
}
