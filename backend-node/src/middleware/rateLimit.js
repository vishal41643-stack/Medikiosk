import rateLimit from "express-rate-limit";
import { config } from "../config/env.js";

function createLimiter({ windowMs, max, detail }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.NODE_ENV === "test",
    handler: (_req, res) => {
      res.status(429).json({ detail });
    },
  });
}

export const authRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  detail: "Too many authentication attempts. Please try again shortly.",
});

export const aiRateLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  detail: "Too many AI processing requests. Please slow down.",
});

export const apiRateLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 300,
  detail: "Too many requests. Please try again shortly.",
});
