import { Router } from "express";
import { config } from "../config/env.js";
import { checkDatabaseHealth, getPrismaClient } from "../config/prisma.js";

export function createHealthRouter({
  prisma = getPrismaClient(),
  aiGateway = null,
} = {}) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({
      message: `${config.APP_NAME} API is running`,
      status: "success",
      version: config.APP_VERSION,
    });
  });

  router.get("/health", async (_req, res) => {
    const dbHealth = await checkDatabaseHealth(prisma);
    const aiHealth = aiGateway ? await aiGateway.checkAllHealth() : null;

    const status = dbHealth.ok ? "healthy" : "degraded";
    const statusCode = dbHealth.ok ? 200 : 503;

    res.status(statusCode).json({
      status,
      service: "medikiosk-backend",
      version: config.APP_VERSION,
      database: dbHealth,
      ...(aiHealth ? { ai_services: aiHealth } : {}),
    });
  });

  return router;
}
