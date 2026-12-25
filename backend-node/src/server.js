import { seedDefaultDoctors } from "../prisma/seed.js";
import { createApp } from "./app.js";
import { config } from "./config/env.js";
import { logger } from "./config/logger.js";
import { disconnectDatabase, getPrismaClient } from "./config/prisma.js";
import { createAiGateway } from "./services/ai/aiGateway.js";
import { createStorageService } from "./services/storageService.js";

async function startServer() {
  const prisma = getPrismaClient();
  const aiGateway = createAiGateway();
  const storageService = createStorageService();

  try {
    await prisma.$connect();
    await seedDefaultDoctors(prisma);
  } catch (err) {
    logger.warn(
      { err: err?.message },
      "Database connection or doctor seeding deferred; verify DATABASE_URL and migrations."
    );
  }

  const app = createApp({ prisma, aiGateway, storageService });

  const server = app.listen(config.PORT, "0.0.0.0", () => {
    logger.info(
      { port: config.PORT, env: config.NODE_ENV },
      `${config.APP_NAME} backend listening`
    );
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down server...");
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

startServer();
