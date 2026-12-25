import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { config } from "./config/env.js";
import { logger } from "./config/logger.js";
import { getPrismaClient } from "./config/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { createAsrRouter } from "./routes/asrRoutes.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createConsentRouter } from "./routes/consentRoutes.js";
import { createConversationRouter } from "./routes/conversationRoutes.js";
import { createDoctorRouter } from "./routes/doctorRoutes.js";
import { createDocumentRouter } from "./routes/documentRoutes.js";
import { createHealthRouter } from "./routes/healthRoutes.js";
import { createPatientRouter } from "./routes/patientRoutes.js";
import { createResponseRouter } from "./routes/responseRoutes.js";
import { createSessionRouter } from "./routes/sessionRoutes.js";
import { createSummaryRouter } from "./routes/summaryRoutes.js";
import { createTtsRouter } from "./routes/ttsRoutes.js";
import { createAiGateway } from "./services/ai/aiGateway.js";
import { createStorageService } from "./services/storageService.js";

function buildCorsOptions() {
  const raw = config.CORS_ORIGINS.trim();
  if (!raw || raw === "*") {
    return {
      origin: true,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Patient-Session-Token"],
    };
  }

  const allowed = new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  return {
    origin(origin, callback) {
      if (!origin || allowed.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Patient-Session-Token"],
  };
}

export function createApp({
  prisma = getPrismaClient(),
  aiGateway = createAiGateway(),
  storageService = createStorageService(),
  routers = null,
} = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors(buildCorsOptions()));

  if (config.NODE_ENV !== "test") {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === "/health",
        },
      })
    );
  }

  app.use(apiRateLimiter);
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use("/", createHealthRouter({ prisma, aiGateway }));

  const activeRouters = routers ?? [
    { prefix: "/auth", router: createAuthRouter({ prisma }) },
    { prefix: "/patients", router: createPatientRouter({ prisma }) },
    { prefix: "/sessions", router: createSessionRouter({ prisma }) },
    { prefix: "/consents", router: createConsentRouter({ prisma }) },
    { prefix: "/doctors", router: createDoctorRouter({ prisma }) },
    { prefix: "/responses", router: createResponseRouter({ prisma }) },
    {
      prefix: "/documents",
      router: createDocumentRouter({ prisma, aiGateway, storageService }),
    },
    {
      prefix: "/conversation",
      router: createConversationRouter({ prisma, aiGateway }),
    },
    { prefix: "/asr", router: createAsrRouter({ prisma, aiGateway }) },
    { prefix: "/tts", router: createTtsRouter({ aiGateway }) },
    { prefix: "/summaries", router: createSummaryRouter({ prisma, aiGateway }) },
  ];

  for (const { prefix, router } of activeRouters) {
    app.use(prefix, router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
