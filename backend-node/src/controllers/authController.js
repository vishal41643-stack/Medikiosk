import { config } from "../config/env.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createDoctorRepository } from "../repositories/doctorRepository.js";
import { timingSafeEqualStr, verifyPassword } from "../utils/crypto.js";
import {
  ForbiddenError,
  AppError,
  UnauthorizedError,
} from "../utils/errors.js";
import { createAccessToken } from "../middleware/auth.js";

export function createAuthController({ prisma }) {
  const doctorRepo = createDoctorRepository(prisma);

  return {
    async physicianLogin(req, res, next) {
      try {
        const { username, password } = req.validatedBody;
        const doctorId = Number(username);

        if (!Number.isInteger(doctorId) || doctorId <= 0) {
          await recordAuditLog(
            {
              actorType: "anonymous",
              actorId: String(username),
              action: "PHYSICIAN_LOGIN_FAILED",
              entityType: "doctor",
              metadata: { reason: "invalid_doctor_id_format" },
              ipAddress: getClientIp(req),
            },
            prisma
          );
          throw new UnauthorizedError("Invalid doctor ID or password");
        }

        const doctor = await doctorRepo.findById(doctorId);
        if (!doctor) {
          throw new UnauthorizedError("Invalid doctor ID or password");
        }

        if (!doctor.isActive) {
          throw new ForbiddenError("Doctor account is inactive");
        }

        const valid = await verifyPassword(password, doctor.passwordHash);
        if (!valid) {
          await recordAuditLog(
            {
              actorType: "doctor",
              actorId: String(doctor.id),
              action: "PHYSICIAN_LOGIN_FAILED",
              entityType: "doctor",
              entityId: String(doctor.id),
              metadata: { reason: "invalid_password" },
              ipAddress: getClientIp(req),
            },
            prisma
          );
          throw new UnauthorizedError("Invalid doctor ID or password");
        }

        const accessToken = createAccessToken(String(doctor.id), doctor.role);

        await recordAuditLog(
          {
            actorType: "doctor",
            actorId: String(doctor.id),
            action: "PHYSICIAN_LOGIN_SUCCESS",
            entityType: "doctor",
            entityId: String(doctor.id),
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({
          access_token: accessToken,
          token_type: "bearer",
          role: doctor.role,
        });
      } catch (err) {
        return next(err);
      }
    },

    async adminLogin(req, res, next) {
      try {
        const { username, password } = req.validatedBody;
        const adminUsername = config.ADMIN_USERNAME;
        const adminPassword = config.ADMIN_PASSWORD;

        if (!adminUsername || !adminPassword) {
          throw new AppError(500, "Admin credentials are not configured");
        }

        const usernameMatch = timingSafeEqualStr(username, adminUsername);
        const passwordMatch = timingSafeEqualStr(password, adminPassword);

        if (!usernameMatch || !passwordMatch) {
          await recordAuditLog(
            {
              actorType: "anonymous",
              actorId: String(username),
              action: "ADMIN_LOGIN_FAILED",
              entityType: "admin",
              ipAddress: getClientIp(req),
            },
            prisma
          );
          throw new UnauthorizedError("Invalid admin credentials");
        }

        const accessToken = createAccessToken(adminUsername, "admin");

        await recordAuditLog(
          {
            actorType: "admin",
            actorId: adminUsername,
            action: "ADMIN_LOGIN_SUCCESS",
            entityType: "admin",
            entityId: adminUsername,
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({
          access_token: accessToken,
          token_type: "bearer",
          role: "admin",
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
