import {
  extractBearerToken,
  extractPatientToken,
  getAuthenticatedActor,
  getPatientFromSessionToken,
} from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createPatientRepository } from "../repositories/patientRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";
import { serializePatient } from "../utils/serializers.js";

export function createPatientController({ prisma }) {
  const patientRepo = createPatientRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);

  return {
    async createOrIdentifyPatient(req, res, next) {
      try {
        const { name, age, gender, aadhaar } = req.validatedBody;

        const existing = await patientRepo.findByAadhaar(aadhaar);
        if (existing) {
          await recordAuditLog(
            {
              actorType: "patient",
              actorId: String(existing.id),
              action: "PATIENT_IDENTIFIED",
              entityType: "patient",
              entityId: String(existing.id),
              ipAddress: getClientIp(req),
            },
            prisma
          );
          return res.status(200).json(serializePatient(existing));
        }

        let created;
        try {
          created = await patientRepo.create({ name, age, gender, aadhaar });
        } catch (err) {
          if (err?.code === "P2002") {
            const raced = await patientRepo.findByAadhaar(aadhaar);
            if (raced) {
              return res.status(200).json(serializePatient(raced));
            }
            throw new ConflictError("Patient with this Aadhaar already exists");
          }
          throw err;
        }

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(created.id),
            action: "PATIENT_REGISTERED",
            entityType: "patient",
            entityId: String(created.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializePatient(created));
      } catch (err) {
        return next(err);
      }
    },

    async listPatients(_req, res, next) {
      try {
        const patients = await patientRepo.findAll();
        return res.json(patients.map(serializePatient));
      } catch (err) {
        return next(err);
      }
    },

    async getPatient(req, res, next) {
      try {
        const { patientId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const bearerToken = extractBearerToken(req);

        if (patientToken) {
          const patient = await getPatientFromSessionToken(patientId, patientToken, prisma);
          if (!patient) {
            throw new NotFoundError("Patient not found");
          }
          return res.json(serializePatient(patient));
        }

        if (!bearerToken) {
          throw new UnauthorizedError("Authentication credentials required");
        }

        const actor = await getAuthenticatedActor(req, prisma);
        const patient = await patientRepo.findById(patientId);
        if (!patient) {
          throw new NotFoundError("Patient not found");
        }

        if (actor.role === "admin") {
          return res.json(serializePatient(patient));
        }

        const assignedSession = await sessionRepo.findActiveAssignedToDoctor(
          patientId,
          actor.doctor.id
        );
        if (!assignedSession) {
          throw new ForbiddenError("You are not authorized to access this patient record");
        }

        return res.json(serializePatient(patient));
      } catch (err) {
        return next(err);
      }
    },

    async updatePatient(req, res, next) {
      try {
        const { patientId } = req.validatedParams;
        const { name, age, gender, aadhaar } = req.validatedBody;
        const patientToken = extractPatientToken(req);
        const bearerToken = extractBearerToken(req);

        let actorType = "admin";
        let actorId = null;

        if (patientToken) {
          await getPatientFromSessionToken(patientId, patientToken, prisma);
          actorType = "patient";
          actorId = String(patientId);
        } else if (bearerToken) {
          const actor = await getAuthenticatedActor(req, prisma);
          if (actor.role !== "admin") {
            throw new ForbiddenError("Admin or patient session access required");
          }
          actorId = actor.username;
        } else {
          throw new UnauthorizedError("Authentication credentials required");
        }

        const patient = await patientRepo.findById(patientId);
        if (!patient) {
          throw new NotFoundError("Patient not found");
        }

        const conflict = await patientRepo.findOtherWithAadhaar(aadhaar, patientId);
        if (conflict) {
          throw new ConflictError("Another patient with this Aadhaar already exists");
        }

        const updated = await patientRepo.update(patientId, {
          name,
          age,
          gender,
          aadhaar,
        });

        await recordAuditLog(
          {
            actorType,
            actorId,
            action: "PATIENT_UPDATED",
            entityType: "patient",
            entityId: String(updated.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializePatient(updated));
      } catch (err) {
        return next(err);
      }
    },

    async deletePatient(req, res, next) {
      try {
        const { patientId } = req.validatedParams;
        const patient = await patientRepo.findById(patientId);
        if (!patient) {
          throw new NotFoundError("Patient not found");
        }

        await patientRepo.delete(patientId);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "PATIENT_DELETED",
            entityType: "patient",
            entityId: String(patientId),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Patient deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },
  };
}
