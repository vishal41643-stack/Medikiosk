import crypto from "node:crypto";
import path from "node:path";

import {
  extractBearerToken,
  extractPatientToken,
  getAuthenticatedActor,
  validatePatientSession,
} from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createConsentRepository } from "../repositories/consentRepository.js";
import { createDocumentRepository } from "../repositories/documentRepository.js";
import { createPatientRepository } from "../repositories/patientRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { createStorageService } from "../services/storageService.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  PayloadTooLargeError,
  UnauthorizedError,
} from "../utils/errors.js";
import { serializeDocument } from "../utils/serializers.js";

export const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".pdf",
]);
export const MAX_DOCUMENT_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".pdf": "application/pdf",
};

function sanitizeFilename(filename) {
  const base = path.basename(String(filename || "document")).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base || "document";
}

function hasValidMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return false;
  }
  if (ext === ".pdf") {
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    ); // %PDF-
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === ".png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  return false;
}

function validateDocumentFile(file) {
  if (!file || !file.originalname) {
    throw new BadRequestError("Document file is required");
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) {
    throw new BadRequestError(
      "Unsupported file type. Allowed formats: JPG, JPEG, PNG, PDF."
    );
  }
  if (!file.buffer || file.buffer.length === 0) {
    throw new BadRequestError("Uploaded file is empty");
  }
  if (file.buffer.length > MAX_DOCUMENT_FILE_SIZE) {
    throw new PayloadTooLargeError("File exceeds maximum allowed size of 20 MB");
  }
  if (!hasValidMagicBytes(file.buffer, ext)) {
    throw new BadRequestError(
      "Invalid file content. Uploaded file signature does not match its declared format."
    );
  }
  return ext;
}

async function authorizeSessionAccess({ sessionId, req, prisma, sessionRepo }) {
  const patientToken = extractPatientToken(req);
  const bearerToken = extractBearerToken(req);

  if (patientToken) {
    const session = await validatePatientSession(sessionId, patientToken, prisma);
    return { actorType: "patient", actorId: String(session.patientId), session };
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
    throw new ForbiddenError(
      "You can only access documents for your assigned sessions"
    );
  }

  return {
    actorType: actor.role === "admin" ? "admin" : "doctor",
    actorId: actor.role === "admin" ? actor.username : String(actor.doctor.id),
    session,
  };
}

export function createDocumentController({
  prisma,
  aiGateway,
  storageService = createStorageService(),
}) {
  const documentRepo = createDocumentRepository(prisma);
  const patientRepo = createPatientRepository(prisma);
  const sessionRepo = createSessionRepository(prisma);
  const consentRepo = createConsentRepository(prisma);

  return {
    async uploadDocument(req, res, next) {
      try {
        const {
          patient_id: patientId,
          session_id: sessionId,
          document_type: documentType,
        } = req.validatedBody;

        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        const patient = await patientRepo.findById(patientId);
        if (!patient) {
          throw new NotFoundError("Patient not found");
        }
        if (session.patientId !== patient.id) {
          throw new ForbiddenError("Session does not belong to this patient");
        }

        const consent = await consentRepo.findBySessionId(session.id);
        if (!consent || !consent.captureConsent || consent.revoked) {
          throw new ForbiddenError(
            "Valid non-revoked capture consent is required to upload documents"
          );
        }

        const ext = validateDocumentFile(req.file);
        const cleanFilename = sanitizeFilename(req.file.originalname);
        const storagePath = `sessions/${session.id}/${crypto.randomUUID()}_${cleanFilename}`;
        const contentType = MIME_BY_EXT[ext] || req.file.mimetype || "application/octet-stream";

        await storageService.uploadDocument({
          fileBytes: req.file.buffer,
          storagePath,
          contentType,
        });

        const doc = await documentRepo.create({
          patientId: patient.id,
          sessionId: session.id,
          filename: cleanFilename,
          documentType,
          filePath: storagePath,
          processingStatus: "pending",
        });

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(patient.id),
            action: "DOCUMENT_UPLOADED",
            entityType: "document",
            entityId: String(doc.id),
            sessionId: session.id,
            metadata: { filename: cleanFilename, documentType },
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.status(200).json(serializeDocument(doc));
      } catch (err) {
        return next(err);
      }
    },

    async processDocument(req, res, next) {
      let doc = null;
      try {
        const { documentId } = req.validatedParams;
        doc = await documentRepo.findById(documentId);
        if (!doc) {
          throw new NotFoundError("Document not found");
        }

        const auth = await authorizeSessionAccess({
          sessionId: doc.sessionId,
          req,
          prisma,
          sessionRepo,
        });

        const fileBytes = await storageService.downloadDocument(doc.filePath);

        await documentRepo.update(doc.id, { processingStatus: "processing" });

        const ext = path.extname(doc.filename || doc.filePath || "").toLowerCase();
        const ocrResult = await aiGateway.ocr.processDocument({
          buffer: fileBytes,
          filename: doc.filename,
          mimetype: MIME_BY_EXT[ext] || "application/octet-stream",
        });

        const updated = await documentRepo.update(doc.id, {
          ocrText: ocrResult.ocrText,
          extractedData: ocrResult.extractedPayload,
          confidence: ocrResult.confidence,
          processingStatus: "completed",
        });

        await recordAuditLog(
          {
            actorType: auth.actorType,
            actorId: auth.actorId,
            action: "DOCUMENT_OCR_COMPLETED",
            entityType: "document",
            entityId: String(updated.id),
            sessionId: updated.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json(serializeDocument(updated));
      } catch (err) {
        if (doc?.id) {
          try {
            await documentRepo.update(doc.id, { processingStatus: "failed" });
          } catch {
            // ignore secondary failure
          }
        }
        return next(err);
      }
    },

    async getExtractedData(req, res, next) {
      try {
        const { documentId } = req.validatedParams;
        const doc = await documentRepo.findById(documentId);
        if (!doc) {
          throw new NotFoundError("Document not found");
        }

        await authorizeSessionAccess({
          sessionId: doc.sessionId,
          req,
          prisma,
          sessionRepo,
        });

        let extractedObj = doc.extractedData ?? null;
        if (typeof extractedObj === "string") {
          try {
            extractedObj = JSON.parse(extractedObj);
          } catch {
            extractedObj = {};
          }
        }

        return res.json({
          document_id: doc.id,
          filename: doc.filename,
          document_type: doc.documentType,
          processing_status: doc.processingStatus,
          ocr_text: doc.ocrText ?? null,
          confidence: doc.confidence ?? null,
          extracted_data: extractedObj,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getSessionTimeline(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        await authorizeSessionAccess({
          sessionId,
          req,
          prisma,
          sessionRepo,
        });

        const completedDocs = await documentRepo.findCompletedBySessionId(sessionId);
        const timeline = await aiGateway.summary.buildTimeline({
          sessionId,
          documents: completedDocs,
        });

        return res.json(timeline);
      } catch (err) {
        return next(err);
      }
    },

    async listDocuments(_req, res, next) {
      try {
        const docs = await documentRepo.findAll();
        return res.json(docs.map(serializeDocument));
      } catch (err) {
        return next(err);
      }
    },

    async getDocumentFile(req, res, next) {
      try {
        const { documentId } = req.validatedParams;
        const doc = await documentRepo.findById(documentId);
        if (!doc) {
          throw new NotFoundError("Document not found");
        }

        const auth = await authorizeSessionAccess({
          sessionId: doc.sessionId,
          req,
          prisma,
          sessionRepo,
        });

        const fileBytes = await storageService.downloadDocument(doc.filePath);
        const ext = path.extname(doc.filename || doc.filePath || "").toLowerCase();
        const contentType = MIME_BY_EXT[ext] || "application/octet-stream";

        await recordAuditLog(
          {
            actorType: auth.actorType,
            actorId: auth.actorId,
            action: "DOCUMENT_FILE_ACCESSED",
            entityType: "document",
            entityId: String(doc.id),
            sessionId: doc.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        res.setHeader("Content-Type", contentType);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${sanitizeFilename(doc.filename)}"`
        );
        return res.status(200).send(fileBytes);
      } catch (err) {
        return next(err);
      }
    },

    async getDocument(req, res, next) {
      try {
        const { documentId } = req.validatedParams;
        const doc = await documentRepo.findById(documentId);
        if (!doc) {
          throw new NotFoundError("Document not found");
        }

        await authorizeSessionAccess({
          sessionId: doc.sessionId,
          req,
          prisma,
          sessionRepo,
        });

        return res.json(serializeDocument(doc));
      } catch (err) {
        return next(err);
      }
    },

    async deleteDocument(req, res, next) {
      try {
        const { documentId } = req.validatedParams;
        const doc = await documentRepo.findById(documentId);
        if (!doc) {
          throw new NotFoundError("Document not found");
        }

        if (doc.filePath) {
          try {
            await storageService.deleteDocument(doc.filePath);
          } catch {
            // Do not block metadata cleanup if storage object is already removed
          }
        }

        await documentRepo.delete(doc.id);

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: req.actor?.username ?? "admin",
            action: "DOCUMENT_DELETED",
            entityType: "document",
            entityId: String(doc.id),
            sessionId: doc.sessionId,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({ detail: "Document deleted successfully" });
      } catch (err) {
        return next(err);
      }
    },
  };
}
