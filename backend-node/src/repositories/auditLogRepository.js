import { getPrismaClient } from "../config/prisma.js";
import { logger } from "../config/logger.js";

export async function recordAuditLog(
  {
    actorType,
    actorId = null,
    action,
    entityType,
    entityId = null,
    sessionId = null,
    metadata = null,
    ipAddress = null,
  },
  prisma = getPrismaClient()
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorType,
        actorId: actorId !== null && actorId !== undefined ? String(actorId) : null,
        action,
        entityType,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        sessionId: sessionId !== null && sessionId !== undefined ? Number(sessionId) : null,
        metadata: metadata ?? undefined,
        ipAddress: ipAddress || null,
      },
    });
  } catch (err) {
    logger.warn(
      { action, entityType, err: err?.message },
      "Failed to write audit log entry"
    );
  }
}

export function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
}
