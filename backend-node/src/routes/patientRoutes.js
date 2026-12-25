import { Router } from "express";
import { createPatientController } from "../controllers/patientController.js";
import { requireAdmin } from "../middleware/auth.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  patientCreateSchema,
  patientIdParamSchema,
} from "../validators/patientValidator.js";

export function createPatientRouter({ prisma }) {
  const router = Router();
  const controller = createPatientController({ prisma });

  router.post(
    "/",
    validateBody(patientCreateSchema),
    controller.createOrIdentifyPatient
  );

  router.get("/", requireAdmin(prisma), controller.listPatients);

  router.get(
    "/:patientId",
    validateParams(patientIdParamSchema),
    controller.getPatient
  );

  router.put(
    "/:patientId",
    validateParams(patientIdParamSchema),
    validateBody(patientCreateSchema),
    controller.updatePatient
  );

  router.delete(
    "/:patientId",
    requireAdmin(prisma),
    validateParams(patientIdParamSchema),
    controller.deletePatient
  );

  return router;
}
