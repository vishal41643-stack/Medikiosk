import { config } from "../config/env.js";
import {
  extractBearerToken,
  extractPatientToken,
  getAuthenticatedActor,
  validatePatientSession,
} from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createDoctorRepository } from "../repositories/doctorRepository.js";
import { createPatientRepository } from "../repositories/patientRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { generatePatientToken, hashPatientToken } from "../utils/crypto.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";
import {
  serializeDoctorPublic,
  serializeSession,
  serializeSessionCreate,
} from "../utils/serializers.js";

const VALID_SESSION_STATUSES = new Set(["active", "completed", "cancelled"]);

export function createSessionController({ prisma }) {
  const sessionRepo = createSessionRepository(prisma);
  const patientRepo = createPatientRepository(prisma);
  const doctorRepo = createDoctorRepository(prisma);

  return {
    async createSession(req, res, next) {
      try {
        const { patient_id: patientId, doctor_id: doctorId } = req.validatedBody;

        const patient = await patientRepo.findById(patientId);
        if (!patient) {
          throw new NotFoundError("Patient not found");
        }

        if (doctorId !== null && doctorId !== undefined) {
          const doctor = await doctorRepo.findById(doctorId);
          if (!doctor) {
            throw new NotFoundError("Doctor not found");
          }
          if (!doctor.isActive) {
            throw new BadRequestError("Doctor account is inactive");
          }
        }

        const rawToken = generatePatientToken();
        const tokenHash = hashPatientToken(rawToken);
        const expiresAt = new Date(
          Date.now() + config.PATIENT_TOKEN_EXPIRE_MINUTES * 60 * 1000
        );

        const session = await sessionRepo.create({
          patientId,
          doctorId: doctorId ?? null,
          status: "active",
          sessionTokenHash: tokenHash,
          sessionTokenExpiresAt: expiresAt,
        });

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(patientId),
            action: "SESSION_CREATED",
            entityType: "session",
            entityId: String(session.id),
            sessionId: session.id,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res
          .status(200)
          .json(serializeSessionCreate(session, rawToken, expiresAt));
      } catch (err) {
        return next(err);
      }
    },

    async assignDoctor(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const { mode } = req.validatedQuery;
        const patientToken = extractPatientToken(req);
        const bearerToken = extractBearerToken(req);

        let session;
        let actorType = "patient";
        let actorId = null;

        if (patientToken) {
          session = await validatePatientSession(sessionId, patientToken, prisma);
          actorId = String(session.patientId);
        } else if (bearerToken) {
          const actor = await getAuthenticatedActor(req, prisma);
          if (actor.role !== "admin") {
            throw new ForbiddenError(
              "Only the patient session or an admin can assign a doctor"
            );
          }
          actorType = "admin";
          actorId = actor.username;
          session = await sessionRepo.findById(sessionId);
          if (!session) {
            throw new NotFoundError("Session not found");
          }
        } else {
          throw new UnauthorizedError("Authentication credentials required");
        }

        if (session.status !== "active") {
          throw new BadRequestError("Cannot assign doctor to a closed session");
        }

        const normalizedMode = String(mode || "").trim().toLowerCase();
        if (!normalizedMode) {
          throw new BadRequestError("Consultation mode is required");
        }

        let department;
        if (normalizedMode === "ayush") {
          department = "AYUSH";
        } else if (normalizedMode === "allopathy") {
          department = "General Medicine";
        } else {
          throw new BadRequestError("Invalid consultation mode.");
        }

        const doctor = await doctorRepo.findFirstActiveByDepartment(department);
        if (!doctor) {
          throw new NotFoundError(
            `No active doctor found for ${department}. Please register a doctor for this department.`
          );
        }

        const updated = await sessionRepo.update(session.id, {
          doctorId: doctor.id,
        });

        await recordAuditLog(
          {
            actorType,
            actorId,
            action: "DOCTOR_ASSIGNED",
            entityType: "session",
            entityId: String(updated.id),
            sessionId: updated.id,
            metadata: { doctorId: doctor.id, mode: normalizedMode, department },
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeSession(updated));
      } catch (err) {
        return next(err);
      }
    },

    async listSessions(req, res, next) {
      try {
        const actor = req.actor;
        const sessions =
          actor.role === "physician"
            ? await sessionRepo.findByDoctorId(actor.doctor.id)
            : await sessionRepo.findAll();

        return res.json(sessions.map(serializeSession));
      } catch (err) {
        return next(err);
      }
    },

    async getAssignedDoctor(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        if (!session.doctorId) {
          throw new NotFoundError("No doctor assigned to this session");
        }

        const doctor = await doctorRepo.findById(session.doctorId);
        if (!doctor || !doctor.isActive) {
          throw new NotFoundError("Assigned doctor is not available");
        }

        return res.json(serializeDoctorPublic(doctor));
      } catch (err) {
        return next(err);
      }
    },

    async getSession(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const bearerToken = extractBearerToken(req);

        if (patientToken) {
          const session = await validatePatientSession(sessionId, patientToken, prisma);
          return res.json(serializeSession(session));
        }

        if (!bearerToken) {
          throw new UnauthorizedError("Authentication credentials required");
        }

        const actor = await getAuthenticatedActor(req, prisma);
        const session = await sessionRepo.findById(sessionId);
        if (!session) {
          throw new NotFoundError("Session not found");
        }

        if (actor.role === "physician" && session.doctorId !== actor.doctor.id) {
          throw new ForbiddenError("You can only view sessions assigned to you");
        }

        return res.json(serializeSession(session));
      } catch (err) {
        return next(err);
      }
    },

    async updateSession(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const session = await sessionRepo.findById(sessionId);
        if (!session) {
          throw new NotFoundError("Session not found");
        }

        const data = {};
        if (req.body.doctor_id !== undefined) {
          if (req.body.doctor_id === null) {
            data.doctorId = null;
          } else {
            const doctor = await doctorRepo.findById(req.body.doctor_id);
            if (!doctor) {
              throw new NotFoundError("Doctor not found");
            }
            if (!doctor.isActive) {
              throw new BadRequestError("Doctor account is inactive");
            }
            data.doctorId = doctor.id;
          }
        }

        if (req.body.status !== undefined) {
          const status = String(req.body.status).trim().toLowerCase();
          if (!VALID_SESSION_STATUSES.has(status)) {
            throw new BadRequestError(
              "Invalid session status. Must be active, completed, or cancelled."
            );
          }
          data.status = status;
        }

        const updated = await sessionRepo.update(session.id, data);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "SESSION_UPDATED",
            entityType: "session",
            entityId: String(updated.id),
            sessionId: updated.id,
            metadata: data,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeSession(updated));
      } catch (err) {
        return next(err);
      }
    },

    async deleteSession(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const session = await sessionRepo.findById(sessionId);
        if (!session) {
          throw new NotFoundError("Session not found");
        }

        if (session.status === "active") {
          throw new BadRequestError("Cannot delete an active session");
        }

        try {
          await sessionRepo.delete(session.id);
        } catch (err) {
          if (err?.code === "P2003") {
            throw new ConflictError("Cannot delete session with dependent records");
          }
          throw err;
        }

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "SESSION_DELETED",
            entityType: "session",
            entityId: String(session.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Session deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },
  };
}
