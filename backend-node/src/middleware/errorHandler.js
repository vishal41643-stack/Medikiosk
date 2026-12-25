import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/errors.js";

/**
 * Centralized Express error handler preserving FastAPI-compatible `{ detail }` JSON responses.
 */
export function errorHandler(err, req, res, _next) {
  if (res.headersSent) {
    return;
  }

  if (err instanceof AppError) {
    for (const [key, value] of Object.entries(err.headers || {})) {
      res.setHeader(key, value);
    }
    return res.status(err.statusCode).json({ detail: err.detail });
  }

  if (err instanceof ZodError) {
    const detail = err.issues.map((issue) => ({
      loc: issue.path,
      msg: issue.message,
      type: issue.code,
    }));
    return res.status(422).json({ detail });
  }

  // Multer errors
  if (err && err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ detail: "Uploaded file exceeds maximum allowed size" });
    }
    return res.status(400).json({ detail: err.message || "Invalid multipart file upload" });
  }

  // Prisma known request errors
  if (err && typeof err.code === "string" && err.code.startsWith("P")) {
    if (err.code === "P2002") {
      return res.status(409).json({ detail: "Unique constraint violation" });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ detail: "Record not found" });
    }
    if (err.code === "P2003") {
      return res.status(409).json({ detail: "Related clinical record constraint failed" });
    }
  }

  logger.error(
    {
      err: { message: err?.message, name: err?.name },
      method: req.method,
      path: req.originalUrl,
    },
    "Unhandled server error"
  );

  return res.status(500).json({
    detail: "Internal server error",
  });
}

export function notFoundHandler(req, res) {
  return res.status(404).json({
    detail: `Route ${req.method} ${req.originalUrl} not found`,
  });
}
