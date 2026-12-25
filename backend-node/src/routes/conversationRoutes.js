import { Router } from "express";
import { createConversationController } from "../controllers/conversationController.js";
import { aiRateLimiter } from "../middleware/rateLimit.js";
import { validateBody, validateParams } from "../middleware/validate.js";
import {
  conversationAnswerSchema,
  conversationStartSchema,
} from "../validators/conversationValidator.js";
import { sessionIdParamSchema } from "../validators/sessionValidator.js";

export function createConversationRouter({ prisma, aiGateway }) {
  const router = Router();
  const controller = createConversationController({ prisma, aiGateway });

  router.post(
    "/start",
    aiRateLimiter,
    validateBody(conversationStartSchema),
    controller.startConversation
  );

  router.post(
    "/answer",
    aiRateLimiter,
    validateBody(conversationAnswerSchema),
    controller.answerConversation
  );

  router.get(
    "/:sessionId/next",
    validateParams(sessionIdParamSchema),
    controller.getNextQuestion
  );

  return router;
}
