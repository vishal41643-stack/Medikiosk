import { Router } from "express";
import multer from "multer";
import { createAsrController } from "../controllers/asrController.js";
import { aiRateLimiter } from "../middleware/rateLimit.js";
import { validateQuery } from "../middleware/validate.js";
import { MAX_AUDIO_FILE_SIZE } from "../services/ai/sarvam/sarvamService.js";
import { asrTranscribeQuerySchema } from "../validators/aiValidator.js";

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_FILE_SIZE,
  },
});

export function createAsrRouter({ prisma, aiGateway }) {
  const router = Router();
  const controller = createAsrController({ prisma, aiGateway });

  router.post(
    "/pre-session",
    aiRateLimiter,
    audioUpload.single("file"),
    controller.transcribePreSession
  );

  router.post(
    "/transcribe",
    aiRateLimiter,
    validateQuery(asrTranscribeQuerySchema),
    audioUpload.single("file"),
    controller.transcribeForSession
  );

  return router;
}
