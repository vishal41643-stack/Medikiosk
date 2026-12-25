import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createDoctorRepository } from "../repositories/doctorRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { hashPassword } from "../utils/crypto.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import {
  serializeDoctor,
  serializeDocument,
  serializePatient,
  serializeResponse,
  serializeSession,
  serializeSummary,
} from "../utils/serializers.js";

export function createDoctorController({ prisma }) {
  const doctorRepo = createDoctorRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);

  return {
    async createDoctor(req, res, next) {
      try {
        const { name, password, specialization, department } = req.validatedBody;
        const passwordHash = await hashPassword(password);

        const created = await doctorRepo.create({
          name,
          passwordHash,
          specialization: specialization ?? null,
          department: department ?? null,
          role: "physician",
          isActive: true,
        });

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "DOCTOR_CREATED",
            entityType: "doctor",
            entityId: String(created.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(201).json(serializeDoctor(created));
      } catch (err) {
        return next(err);
      }
    },

    async listDoctors(_req, res, next) {
      try {
        const doctors = await doctorRepo.findAll();
        return res.json(doctors.map(serializeDoctor));
      } catch (err) {
        return next(err);
      }
    },

    async updateDoctor(req, res, next) {
      try {
        const { doctorId } = req.validatedParams;
        const { name, password, specialization, department } = req.validatedBody;

        const existing = await doctorRepo.findById(doctorId);
        if (!existing) {
          throw new NotFoundError("Doctor not found");
        }

        const data = {
          name,
          specialization: specialization ?? null,
          department: department ?? null,
        };
        if (password) {
          data.passwordHash = await hashPassword(password);
        }

        const updated = await doctorRepo.update(doctorId, data);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "DOCTOR_UPDATED",
            entityType: "doctor",
            entityId: String(updated.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeDoctor(updated));
      } catch (err) {
        return next(err);
      }
    },

    async deleteDoctor(req, res, next) {
      try {
        const { doctorId } = req.validatedParams;
        const existing = await doctorRepo.findById(doctorId);
        if (!existing) {
          throw new NotFoundError("Doctor not found");
        }

        try {
          await doctorRepo.delete(doctorId);
        } catch (err) {
          if (err?.code === "P2003") {
            throw new ConflictError("Cannot delete doctor with assigned sessions");
          }
          throw err;
        }

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "DOCTOR_DELETED",
            entityType: "doctor",
            entityId: String(doctorId),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Doctor deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },

    async getDoctorProfile(req, res, next) {
      try {
        const { doctorId } = req.validatedParams;
        if (req.currentDoctor.id !== doctorId) {
          throw new ForbiddenError("You can only view your own doctor profile");
        }
        return res.json(serializeDoctor(req.currentDoctor));
      } catch (err) {
        return next(err);
      }
    },

    async getDoctorSessions(req, res, next) {
      try {
        const { doctorId } = req.validatedParams;
        if (req.currentDoctor.id !== doctorId) {
          throw new ForbiddenError("You can only view your own assigned sessions");
        }
        const sessions = await sessionRepo.findByDoctorId(req.currentDoctor.id);
        return res.json(sessions.map(serializeSession));
      } catch (err) {
        return next(err);
      }
    },

    async getSessionForReview(req, res, next) {
      try {
        const { doctorId, sessionId } = req.validatedParams;
        if (req.currentDoctor.id !== doctorId) {
          throw new ForbiddenError("You can only review your own assigned cases");
        }

        const review = await sessionRepo.findCaseReview(sessionId, req.currentDoctor.id);
        if (!review) {
          throw new NotFoundError("Session not found or not assigned to this doctor");
        }

        if (!review.patient) {
          throw new NotFoundError("Patient not found");
        }

        await recordAuditLog(
          {
            actorType: "doctor",
            actorId: String(req.currentDoctor.id),
            action: "SESSION_CASE_REVIEWED",
            entityType: "session",
            entityId: String(sessionId),
            sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({
          session: serializeSession(review),
          patient: serializePatient(review.patient),
          responses: (review.responses || []).map(serializeResponse),
          documents: (review.documents || []).map(serializeDocument),
          summary: serializeSummary(review.summary),
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
