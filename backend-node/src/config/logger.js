import pino from "pino";
import { config } from "./env.js";

export const logger = pino({
  level: config.NODE_ENV === "test" ? "silent" : config.LOG_LEVEL,
  base: {
    service: "medikiosk-backend",
    version: config.APP_VERSION,
  },
  redact: {
    paths: [
      "req.headers.authorization",
      'req.headers["x-patient-session-token"]',
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "password",
      "*.password",
      "aadhaar",
      "*.aadhaar",
      "token",
      "*.token",
      "patient_token",
      "access_token",
      "apiKey",
      "*.apiKey",
      "api_key",
      "*.api_key",
      "sarvam_api_key",
      "gemini_api_key",
      "supabase_service_key",
      "jwt_secret_key",
      "ocrText",
      "*.ocrText",
      "ocr_text",
      "*.ocr_text",
    ],
    censor: "[REDACTED]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
