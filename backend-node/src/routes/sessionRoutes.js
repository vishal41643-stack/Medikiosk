import { Router } from "express";
import { createSessionController } from "../controllers/sessionController.js";
import { requireAdmin, requireAdminOrPhysician } from "../middleware/auth.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validate.js";
import {
  assignDoctorQuerySchema,
  sessionCreateSchema,
  sessionIdParamSchema,
} from "../validators/sessionValidator.js";

export function createSessionRouter({ prisma }) {
  const router = Router();
  const controller = createSessionController({ prisma });

  router.post(
    "/",
    validateBody(sessionCreateSchema),
    controller.createSession
  );

  router.put(
    "/:sessionId/assign-doctor",
    validateParams(sessionIdParamSchema),
    validateQuery(assignDoctorQuerySchema),
    controller.assignDoctor
  );

  router.get("/", requireAdminOrPhysician(prisma), controller.listSessions);

  router.get(
    "/:sessionId/doctor",
    validateParams(sessionIdParamSchema),
    controller.getAssignedDoctor
  );

  router.get(
    "/:sessionId",
    validateParams(sessionIdParamSchema),
    controller.getSession
  );

  router.put(
    "/:sessionId",
    requireAdmin(prisma),
    validateParams(sessionIdParamSchema),
    controller.updateSession
  );

  router.delete(
    "/:sessionId",
    requireAdmin(prisma),
    validateParams(sessionIdParamSchema),
    controller.deleteSession
  );

  return router;
}
