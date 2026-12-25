import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(BACKEND_ROOT, ".env"), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  APP_NAME: z.string().min(1).default("MediKiosk"),
  APP_VERSION: z.string().min(1).default("2.0.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  DATABASE_URL: z
    .string()
    .default("postgresql://postgres:postgres@localhost:5432/medikiosk?schema=public"),

  JWT_SECRET_KEY: z
    .string()
    .min(8)
    .default("medikiosk_dev_secret_key_change_in_production"),
  JWT_EXPIRES_IN: z.string().min(1).default("60m"),
  PATIENT_TOKEN_EXPIRE_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),

  ADMIN_USERNAME: z.string().default("admin"),
  ADMIN_PASSWORD: z.string().default("admin123"),

  CORS_ORIGINS: z.string().default("*"),

  GEMINI_API_KEY: z.string().default(""),
  GEMINI_VISION_MODEL: z.string().min(1).default("gemini-2.0-flash"),
  GEMINI_EMBEDDING_MODEL: z.string().min(1).default("text-embedding-004"),
  SEMANTIC_RED_FLAG_THRESHOLD: z.coerce.number().min(0).max(1).default(0.72),

  OCR_SERVICE_URL: z.string().default(""),
  SEMANTIC_SERVICE_URL: z.string().default(""),
  SARVAM_API_KEY: z.string().default("mock"),

  SARVAM_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),
  OCR_TIMEOUT_MS: z.coerce.number().int().min(1000).default(120000),
  SEMANTIC_TIMEOUT_MS: z.coerce.number().int().min(500).default(4000),
  TTS_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30000),

  SUPABASE_URL: z.string().default(""),
  SUPABASE_SERVICE_KEY: z.string().default(""),
  SUPABASE_BUCKET: z.string().min(1).default("medical-documents"),
});

export function loadConfig(overrides = {}) {
  const merged = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(merged);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const cfg = parsed.data;
  if (cfg.NODE_ENV === "production") {
    if (cfg.JWT_SECRET_KEY.includes("change_") || cfg.JWT_SECRET_KEY.length < 32) {
      throw new Error("JWT_SECRET_KEY must be a secure random value (32+ chars) in production");
    }
    if (cfg.ADMIN_PASSWORD === "admin123" || cfg.ADMIN_PASSWORD.length < 8) {
      throw new Error("ADMIN_PASSWORD must be changed from default and be at least 8 chars in production");
    }
    if (cfg.CORS_ORIGINS.trim() === "*") {
      throw new Error("CORS_ORIGINS cannot be '*' in production; specify explicit frontend origin(s)");
    }
  }

  return cfg;
}

export const config = loadConfig();
export { BACKEND_ROOT };
