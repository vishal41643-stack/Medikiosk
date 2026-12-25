import { Router } from "express";
import { createDoctorController } from "../controllers/doctorController.js";
import { requireAdmin, requirePhysician } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  doctorCreateSchema,
  doctorIdParamSchema,
  doctorReviewParamSchema,
  doctorUpdateSchema,
} from "../validators/doctorValidator.js";

export function createDoctorRouter({ prisma }) {
  const router = Router();
  const controller = createDoctorController({ prisma });

  router.post(
    "/",
    requireAdmin(prisma),
    validateBody(doctorCreateSchema),
    controller.createDoctor
  );

  router.get("/", requireAdmin(prisma), controller.listDoctors);

  router.put(
    "/:doctorId",
    requireAdmin(prisma),
    validateParams(doctorIdParamSchema),
    validateBody(doctorUpdateSchema),
    controller.updateDoctor
  );

  router.delete(
    "/:doctorId",
    requireAdmin(prisma),
    validateParams(doctorIdParamSchema),
    controller.deleteDoctor
  );

  router.get(
    "/:doctorId",
    requirePhysician(prisma),
    validateParams(doctorIdParamSchema),
    controller.getDoctorProfile
  );

  router.get(
    "/:doctorId/sessions",
    requirePhysician(prisma),
    validateParams(doctorIdParamSchema),
    controller.getDoctorSessions
  );

  router.get(
    "/:doctorId/sessions/:sessionId/review",
    requirePhysician(prisma),
    validateParams(doctorReviewParamSchema),
    controller.getSessionForReview
  );

  return router;
}
