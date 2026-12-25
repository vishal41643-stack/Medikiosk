import {
  extractBearerToken,
  extractPatientToken,
  getAuthenticatedActor,
  validatePatientSession,
} from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createConsentRepository } from "../repositories/consentRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";
import { serializeConsent } from "../utils/serializers.js";

export function createConsentController({ prisma }) {
  const consentRepo = createConsentRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);

  return {
    async createConsent(req, res, next) {
      try {
        const {
          session_id: sessionId,
          capture_consent: captureConsent,
          sharing_consent: sharingConsent,
          language,
        } = req.validatedBody;

        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        const existing = await consentRepo.findBySessionId(session.id);
        if (existing) {
          throw new ConflictError("Consent already recorded for this session");
        }

        let created;
        try {
          created = await consentRepo.create({
            sessionId: session.id,
            captureConsent,
            sharingConsent,
            language: language ?? null,
          });
        } catch (err) {
          if (err?.code === "P2002") {
            throw new ConflictError("Consent already recorded for this session");
          }
          throw err;
        }

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(session.patientId),
            action: "CONSENT_RECORDED",
            entityType: "consent",
            entityId: String(created.id),
            sessionId: session.id,
            metadata: {
              captureConsent,
              sharingConsent,
              language: language ?? null,
            },
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializeConsent(created));
      } catch (err) {
        return next(err);
      }
    },

    async getConsentBySession(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const bearerToken = extractBearerToken(req);

        if (patientToken) {
          await validatePatientSession(sessionId, patientToken, prisma);
        } else if (bearerToken) {
          const actor = await getAuthenticatedActor(req, prisma);
          const session = await sessionRepo.findById(sessionId);
          if (!session) {
            throw new NotFoundError("Session not found");
          }
          if (actor.role === "physician" && session.doctorId !== actor.doctor.id) {
            throw new ForbiddenError(
              "You can only access consent for sessions assigned to you"
            );
          }
        } else {
          throw new UnauthorizedError("Authentication credentials required");
        }

        const consent = await consentRepo.findBySessionId(sessionId);
        if (!consent) {
          throw new NotFoundError("Consent not found for this session");
        }

        return res.json(serializeConsent(consent));
      } catch (err) {
        return next(err);
      }
    },

    async revokeConsent(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        const consent = await consentRepo.findBySessionId(session.id);
        if (!consent) {
          throw new NotFoundError("Consent not found for this session");
        }

        const updated = consent.revoked
          ? consent
          : await consentRepo.revoke(session.id, new Date());

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(session.patientId),
            action: "CONSENT_REVOKED",
            entityType: "consent",
            entityId: String(updated.id),
            sessionId: session.id,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeConsent(updated));
      } catch (err) {
        return next(err);
      }
    },
  };
}
