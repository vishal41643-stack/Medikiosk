import {
  extractBearerToken,
  extractPatientToken,
  getAuthenticatedActor,
  validatePatientSession,
} from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createDocumentRepository } from "../repositories/documentRepository.js";
import { createRedFlagRepository } from "../repositories/redFlagRepository.js";
import { createResponseRepository } from "../repositories/responseRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { createSummaryRepository } from "../repositories/summaryRepository.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";
import { serializeSummary } from "../utils/serializers.js";

const ALLOWED_SUMMARY_STATUSES = new Set(["draft", "accepted", "rejected"]);

function parseJsonContent(raw) {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw === "object") {
    return raw;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) {
      throw new BadRequestError("Summary content cannot be empty");
    }
    try {
      return JSON.parse(trimmed);
    } catch {
      return { raw_text: trimmed };
    }
  }
  throw new BadRequestError("Unsupported summary content format");
}

async function authorizeSummarySessionAccess({
  sessionId,
  req,
  prisma,
  sessionRepo,
  allowAdmin = false,
}) {
  const patientToken = extractPatientToken(req);
  const bearerToken = extractBearerToken(req);

  if (patientToken) {
    const session = await validatePatientSession(sessionId, patientToken, prisma);
    return { accessType: "patient", actorId: String(session.patientId), session };
  }

  if (!bearerToken) {
    throw new UnauthorizedError("Authentication credentials required");
  }

  const actor = await getAuthenticatedActor(req, prisma);
  const session = await sessionRepo.findById(sessionId);
  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (actor.role === "admin") {
    if (!allowAdmin) {
      throw new ForbiddenError("Physician or patient session access required");
    }
    return { accessType: "admin", actorId: actor.username, session };
  }

  if (session.doctorId !== actor.doctor.id) {
    throw new ForbiddenError("You are not assigned to this session");
  }

  return { accessType: "doctor", actorId: String(actor.doctor.id), session };
}

export function createSummaryController({ prisma, aiGateway }) {
  const summaryRepo = createSummaryRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);
  const responseRepo = createResponseRepository(prisma);
  const documentRepo = createDocumentRepository(prisma);
  const redFlagRepo = createRedFlagRepository(prisma);

  return {
    async generateSessionSummary(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const auth = await authorizeSummarySessionAccess({
          sessionId,
          req,
          prisma,
          sessionRepo,
          allowAdmin: false,
        });

        const [responses, completedDocs] = await Promise.all([
          responseRepo.findBySessionId(sessionId),
          documentRepo.findCompletedBySessionId(sessionId),
        ]);

        const bridgeResult = await aiGateway.summary.generateSummary({
          sessionId,
          responses,
          documents: completedDocs,
        });

        const caseSheet = bridgeResult?.case_sheet;
        if (!caseSheet || typeof caseSheet !== "object") {
          throw new BadRequestError("Generated summary did not contain a valid case_sheet");
        }

        const saved = await prisma.$transaction(async (tx) => {
          const summary = await summaryRepo.upsertBySessionId(
            sessionId,
            caseSheet,
            tx
          );

          const existingFlags = await redFlagRepo.findBySessionId(sessionId, tx);
          const existingFlagKeys = new Set(
            existingFlags.map((f) => `${f.flagId || ""}:${f.category || ""}`)
          );

          const caseSheetRedFlags =
            caseSheet?.summary?.sections?.red_flags ?? caseSheet?.red_flags ?? [];

          if (Array.isArray(caseSheetRedFlags)) {
            for (const rf of caseSheetRedFlags) {
              const flagId = rf?.flag_id ?? null;
              const category = rf?.category ?? flagId ?? null;
              const key = `${flagId || ""}:${category || ""}`;
              if (!existingFlagKeys.has(key) && (flagId || category)) {
                existingFlagKeys.add(key);
                await redFlagRepo.create(
                  {
                    sessionId,
                    flagId,
                    category,
                    priority: rf?.priority ?? null,
                    matchedPattern: null,
                    matchedFields: [],
                    matchedText: rf?.evidence?.[0]?.text ?? null,
                    explanation: null,
                  },
                  tx
                );
              }
            }
          }

          return summary;
        });

        await recordAuditLog(
          {
            actorType: auth.accessType,
            actorId: auth.actorId,
            action: "SUMMARY_GENERATED",
            entityType: "summary",
            entityId: String(saved.id),
            sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializeSummary(saved));
      } catch (err) {
        return next(err);
      }
    },

    async createSummary(req, res, next) {
      try {
        const { session_id: sessionId, content } = req.validatedBody;
        const auth = await authorizeSummarySessionAccess({
          sessionId,
          req,
          prisma,
          sessionRepo,
          allowAdmin: false,
        });

        const existing = await summaryRepo.findBySessionId(sessionId);
        if (existing) {
          throw new ConflictError("A summary already exists for this session");
        }

        const parsedContent = parseJsonContent(content);
        const created = await summaryRepo.create({
          sessionId,
          content: parsedContent,
          status: "draft",
        });

        await recordAuditLog(
          {
            actorType: auth.accessType,
            actorId: auth.actorId,
            action: "SUMMARY_CREATED",
            entityType: "summary",
            entityId: String(created.id),
            sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializeSummary(created));
      } catch (err) {
        return next(err);
      }
    },

    async listSummaries(_req, res, next) {
      try {
        const summaries = await summaryRepo.findAll();
        return res.json(summaries.map(serializeSummary));
      } catch (err) {
        return next(err);
      }
    },

    async getSummary(req, res, next) {
      try {
        const { summaryId } = req.validatedParams;
        const summary = await summaryRepo.findById(summaryId);
        if (!summary) {
          throw new NotFoundError("Summary not found");
        }

        await authorizeSummarySessionAccess({
          sessionId: summary.sessionId,
          req,
          prisma,
          sessionRepo,
          allowAdmin: true,
        });

        return res.json(serializeSummary(summary));
      } catch (err) {
        return next(err);
      }
    },

    async updateSummary(req, res, next) {
      try {
        const { summaryId } = req.validatedParams;
        const { status, content } = req.validatedBody;

        const summary = await summaryRepo.findById(summaryId);
        if (!summary) {
          throw new NotFoundError("Summary not found");
        }

        const session = await sessionRepo.findById(summary.sessionId);
        if (!session) {
          throw new NotFoundError("Session not found");
        }

        if (session.doctorId !== req.currentDoctor.id) {
          throw new ForbiddenError("You are not assigned to this session");
        }

        const updateData = {
          reviewedById: req.currentDoctor.id,
          reviewedAt: new Date(),
        };

        if (status !== undefined && status !== null) {
          if (!ALLOWED_SUMMARY_STATUSES.has(status)) {
            throw new BadRequestError(
              "Invalid summary status. Allowed values: draft, accepted, rejected"
            );
          }
          updateData.status = status;
        }

        if (content !== undefined && content !== null) {
          updateData.content = parseJsonContent(content);
        }

        const updated = await summaryRepo.update(summary.id, updateData);

        await recordAuditLog(
          {
            actorType: "doctor",
            actorId: String(req.currentDoctor.id),
            action: "SUMMARY_REVIEWED",
            entityType: "summary",
            entityId: String(updated.id),
            sessionId: updated.sessionId,
            metadata: { status: updated.status },
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeSummary(updated));
      } catch (err) {
        return next(err);
      }
    },

    async deleteSummary(req, res, next) {
      try {
        const { summaryId } = req.validatedParams;
        const summary = await summaryRepo.findById(summaryId);
        if (!summary) {
          throw new NotFoundError("Summary not found");
        }

        await summaryRepo.delete(summary.id);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "SUMMARY_DELETED",
            entityType: "summary",
            entityId: String(summaryId),
            sessionId: summary.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Summary deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },
  };
}
