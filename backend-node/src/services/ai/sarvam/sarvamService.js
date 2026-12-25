import path from "node:path";
import { config } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import {
  BadGatewayError,
  BadRequestError,
  PayloadTooLargeError,
  ServiceUnavailableError,
} from "../../../utils/errors.js";
import { createMockAsrProvider } from "../asr/mockAsr.js";

export const SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text";
export const DEFAULT_SARVAM_MODEL = "saaras:v3";
export const DEFAULT_SARVAM_MODE = "transcribe";

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  ".wav",
  ".mp3",
  ".mp4",
  ".m4a",
  ".webm",
  ".ogg",
  ".flac",
]);

export const MAX_AUDIO_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

export function validateAudioUpload(file) {
  if (!file || !file.originalname) {
    throw new BadRequestError("Audio file is required");
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ext) {
    throw new BadRequestError("Audio file must have an extension");
  }
  if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
    throw new BadRequestError(
      "Unsupported audio format. Please upload WAV, MP3, MP4, M4A, WebM, OGG, or FLAC audio."
    );
  }
  if (!file.buffer || file.buffer.length === 0) {
    throw new BadRequestError("Audio file is empty");
  }
  if (file.buffer.length > MAX_AUDIO_FILE_SIZE) {
    throw new PayloadTooLargeError("Audio file is too large");
  }
  return ext;
}

function normalizeAsrResponse(payload, providerFallback = "sarvam") {
  const transcript = payload?.transcript ?? payload?.text ?? "";
  const language = payload?.language ?? payload?.language_code ?? null;
  return {
    text: transcript,
    transcript,
    language,
    language_code: payload?.language_code ?? language,
    provider: payload?.provider || providerFallback,
    duration_ms: payload?.duration_ms ?? null,
    confidence: payload?.confidence ?? null,
    request_id: payload?.request_id ?? null,
  };
}

export function createSarvamService({
  sarvamApiKey = config.SARVAM_API_KEY,
  timeoutMs = config.SARVAM_TIMEOUT_MS,
  fetchImpl = fetch,
  mockProvider = createMockAsrProvider(),
} = {}) {

  return {
    async transcribeAudio({ buffer, originalname, mimetype, languageCode = "unknown" }) {
      const apiKey = String(sarvamApiKey || "").trim();

      if (apiKey && !apiKey.toLowerCase().startsWith("mock")) {
        const form = new FormData();
        const blob = new Blob([buffer], {
          type: mimetype || "application/octet-stream",
        });
        form.append("file", blob, originalname || "audio.webm");
        form.append("model", DEFAULT_SARVAM_MODEL);
        form.append("mode", DEFAULT_SARVAM_MODE);
        if (languageCode) {
          form.append("language_code", languageCode);
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const startTime = Date.now();

        try {
          const response = await fetchImpl(SARVAM_STT_URL, {
            method: "POST",
            headers: {
              "api-subscription-key": apiKey,
            },
            body: form,
            signal: controller.signal,
          });

          const durationMs = Date.now() - startTime;
          logger.info(
            { service: "sarvam-asr", status: response.status, durationMs },
            "Sarvam STT request finished"
          );

          if (!response.ok) {
            throw new BadGatewayError(
              `Sarvam ASR request failed with status ${response.status}`
            );
          }

          const payload = await response.json();
          if (typeof payload?.transcript !== "string") {
            throw new BadGatewayError(
              "Sarvam Speech-to-Text response did not contain a transcript"
            );
          }

          return normalizeAsrResponse(payload, "sarvam");
        } catch (err) {
          if (err?.name === "AbortError") {
            throw new ServiceUnavailableError(
              `Sarvam ASR timed out after ${timeoutMs}ms`
            );
          }
          if (err instanceof BadGatewayError || err instanceof ServiceUnavailableError) {
            throw err;
          }
          throw new BadGatewayError(
            `ASR transcription failed: ${err?.message || "unknown error"}`
          );
        } finally {
          clearTimeout(timer);
        }
      }

      // Offline/local fallback using in-process deterministic MockASRProvider
      const data = mockProvider.transcribe({ originalname });
      return normalizeAsrResponse(data, "mock");
    },
  };
}
