import { Router } from "express";
import { createTtsController } from "../controllers/ttsController.js";
import { aiRateLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { ttsRequestSchema } from "../validators/aiValidator.js";

export function createTtsRouter({ aiGateway }) {
  const router = Router();
  const controller = createTtsController({ aiGateway });

  router.post(
    "/synthesize",
    aiRateLimiter,
    validateBody(ttsRequestSchema),
    controller.synthesize
  );

  return router;
}
