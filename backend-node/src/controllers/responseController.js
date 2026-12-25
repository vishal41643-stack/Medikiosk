import { extractPatientToken, validatePatientSession } from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createConsentRepository } from "../repositories/consentRepository.js";
import { createResponseRepository } from "../repositories/responseRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { serializeResponse } from "../utils/serializers.js";

export function createResponseController({ prisma }) {
  const responseRepo = createResponseRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);
  const consentRepo = createConsentRepository(prisma);

  return {
    async createResponse(req, res, next) {
      try {
        const {
          session_id: sessionId,
          question,
          answer,
          input_type: inputType,
          language,
        } = req.validatedBody;

        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        const consent = await consentRepo.findBySessionId(session.id);
        if (!consent) {
          throw new ForbiddenError("Consent not found for this session");
        }
        if (!consent.captureConsent || consent.revoked) {
          throw new ForbiddenError("Valid capture consent is required");
        }

        const created = await responseRepo.create({
          sessionId: session.id,
          question,
          answer,
          inputType,
          language: language ?? null,
        });

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(session.patientId),
            action: "RESPONSE_CREATED",
            entityType: "response",
            entityId: String(created.id),
            sessionId: session.id,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializeResponse(created));
      } catch (err) {
        return next(err);
      }
    },

    async listResponses(_req, res, next) {
      try {
        const responses = await responseRepo.findAll();
        return res.json(responses.map(serializeResponse));
      } catch (err) {
        return next(err);
      }
    },

    async getResponse(req, res, next) {
      try {
        const { responseId } = req.validatedParams;
        const response = await responseRepo.findById(responseId);
        if (!response) {
          throw new NotFoundError("Response not found");
        }

        const session = await sessionRepo.findById(response.sessionId);
        if (!session || session.doctorId !== req.currentDoctor.id) {
          throw new ForbiddenError(
            "You can only access responses for your assigned sessions"
          );
        }

        return res.json(serializeResponse(response));
      } catch (err) {
        return next(err);
      }
    },

    async updateResponse(req, res, next) {
      try {
        const { responseId } = req.validatedParams;
        const { question, answer, input_type: inputType, language } = req.validatedBody;

        const existing = await responseRepo.findById(responseId);
        if (!existing) {
          throw new NotFoundError("Response not found");
        }

        const session = await sessionRepo.findById(existing.sessionId);
        if (!session || session.doctorId !== req.currentDoctor.id) {
          throw new ForbiddenError(
            "You can only update responses for your assigned sessions"
          );
        }

        const updated = await responseRepo.update(existing.id, {
          question,
          answer,
          inputType,
          language: language ?? null,
        });

        await recordAuditLog(
          {
            actorType: "doctor",
            actorId: String(req.currentDoctor.id),
            action: "RESPONSE_UPDATED",
            entityType: "response",
            entityId: String(updated.id),
            sessionId: updated.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeResponse(updated));
      } catch (err) {
        return next(err);
      }
    },

    async deleteResponse(req, res, next) {
      try {
        const { responseId } = req.validatedParams;
        const existing = await responseRepo.findById(responseId);
        if (!existing) {
          throw new NotFoundError("Response not found");
        }

        await responseRepo.delete(existing.id);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "RESPONSE_DELETED",
            entityType: "response",
            entityId: String(responseId),
            sessionId: existing.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Response deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },
  };
}
