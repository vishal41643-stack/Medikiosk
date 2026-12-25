import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import { getPrismaClient } from "../config/prisma.js";
import { hashPatientToken, timingSafeEqualStr } from "../utils/crypto.js";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../utils/errors.js";

const JWT_ALGORITHM = "HS256";

export function createAccessToken(subject, role) {
  return jwt.sign(
    {
      sub: String(subject),
      role,
    },
    config.JWT_SECRET_KEY,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: config.JWT_EXPIRES_IN,
    }
  );
}

export function decodeToken(token) {
  try {
    const payload = jwt.verify(token, config.JWT_SECRET_KEY, {
      algorithms: [JWT_ALGORITHM],
    });
    const subject = payload?.sub;
    const role = payload?.role;
    if (!subject || !role) {
      throw new Error("Missing token claims");
    }
    return { subject: String(subject), role: String(role) };
  } catch {
    throw new UnauthorizedError("Could not validate authentication credentials", {
      "WWW-Authenticate": "Bearer",
    });
  }
}

export function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== "string") {
    return null;
  }
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function extractPatientToken(req) {
  const raw = req.headers["x-patient-session-token"];
  if (!raw || typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed || null;
}

export async function getAuthenticatedActor(req, prisma = getPrismaClient()) {
  const token = extractBearerToken(req);
  if (!token) {
    return null;
  }

  const { subject, role } = decodeToken(token);

  if (role === "admin") {
    return { role: "admin", doctor: null, username: subject };
  }

  if (role === "physician") {
    const doctorId = Number(subject);
    if (!Number.isInteger(doctorId) || doctorId <= 0) {
      throw new UnauthorizedError("Invalid physician credentials");
    }

    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
    });

    if (!doctor) {
      throw new UnauthorizedError("Doctor not found");
    }

    if (!doctor.isActive) {
      throw new ForbiddenError("Doctor account is inactive");
    }

    return { role: "physician", doctor };
  }

  throw new ForbiddenError("Unsupported authentication role");
}

export async function validatePatientSession(
  sessionId,
  patientToken,
  prisma = getPrismaClient()
) {
  if (!patientToken || !String(patientToken).trim()) {
    throw new UnauthorizedError("Patient session credential required");
  }

  const session = await prisma.session.findUnique({
    where: { id: Number(sessionId) },
  });

  if (!session) {
    throw new NotFoundError("Session not found");
  }

  if (session.status !== "active") {
    throw new UnauthorizedError("Session is no longer active");
  }

  if (!session.sessionTokenHash) {
    throw new UnauthorizedError("Patient session credential is not available");
  }

  const providedHash = hashPatientToken(patientToken);
  if (!timingSafeEqualStr(providedHash, session.sessionTokenHash)) {
    throw new UnauthorizedError("Invalid patient session credential");
  }

  if (
    !session.sessionTokenExpiresAt ||
    session.sessionTokenExpiresAt.getTime() <= Date.now()
  ) {
    throw new UnauthorizedError("Patient session credential has expired");
  }

  return session;
}

export async function getPatientFromSessionToken(
  patientId,
  patientToken,
  prisma = getPrismaClient()
) {
  if (!patientToken) {
    return null;
  }

  const tokenHash = hashPatientToken(patientToken);
  const session = await prisma.session.findFirst({
    where: {
      sessionTokenHash: tokenHash,
      status: "active",
    },
  });

  if (!session) {
    throw new UnauthorizedError("Invalid patient session credential");
  }

  if (
    !session.sessionTokenExpiresAt ||
    session.sessionTokenExpiresAt.getTime() <= Date.now()
  ) {
    throw new UnauthorizedError("Patient session credential has expired");
  }

  if (session.patientId !== Number(patientId)) {
    throw new ForbiddenError("Patient session does not belong to this patient");
  }

  return prisma.patient.findUnique({
    where: { id: Number(patientId) },
  });
}

export function requireAdmin(prisma = getPrismaClient()) {
  return async (req, _res, next) => {
    try {
      const actor = await getAuthenticatedActor(req, prisma);
      if (!actor) {
        throw new UnauthorizedError("Authentication credentials required", {
          "WWW-Authenticate": "Bearer",
        });
      }
      if (actor.role !== "admin") {
        throw new ForbiddenError("Admin access required");
      }
      req.actor = actor;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requirePhysician(prisma = getPrismaClient()) {
  return async (req, _res, next) => {
    try {
      const actor = await getAuthenticatedActor(req, prisma);
      if (!actor) {
        throw new UnauthorizedError("Authentication credentials required", {
          "WWW-Authenticate": "Bearer",
        });
      }
      if (actor.role !== "physician") {
        throw new ForbiddenError("Physician access required");
      }
      req.actor = actor;
      req.currentDoctor = actor.doctor;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireAdminOrPhysician(prisma = getPrismaClient()) {
  return async (req, _res, next) => {
    try {
      const actor = await getAuthenticatedActor(req, prisma);
      if (!actor) {
        throw new UnauthorizedError("Authentication credentials required", {
          "WWW-Authenticate": "Bearer",
        });
      }
      req.actor = actor;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
