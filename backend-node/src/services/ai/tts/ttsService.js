import { config } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { BadGatewayError, ServiceUnavailableError } from "../../../utils/errors.js";
import {
  resolveEdgeVoice,
  sanitizeTextForSpeech,
  streamEdgeAudio,
  synthesizeWithEdgeWs,
} from "./edgeTtsClient.js";

export function createTtsService({
  timeoutMs = config.TTS_TIMEOUT_MS,
  synthesizeFn = synthesizeWithEdgeWs,
  streamFn = streamEdgeAudio,
} = {}) {
  return {
    async synthesize({
      text,
      language_code,
      voice = null,
      gender = null,
      output_format = "mp3",
    }) {
      const resolvedVoice = resolveEdgeVoice({ language_code, voice, gender });
      const textToSpeak = sanitizeTextForSpeech(text);
      const startTime = Date.now();

      try {
        const audioBuffer = await synthesizeFn({
          text: textToSpeak,
          voice: resolvedVoice,
          lang: language_code,
          timeoutMs,
        });

        logger.info(
          {
            service: "edge-tts",
            language_code,
            voice: resolvedVoice,
            bytes: audioBuffer?.length ?? 0,
            durationMs: Date.now() - startTime,
          },
          "Edge TTS synthesis finished"
        );

        return {
          audioBuffer,
          contentType: "audio/mpeg",
          filename: `medikiosk-speech.${output_format || "mp3"}`,
        };
      } catch (err) {
        if (
          err instanceof BadGatewayError ||
          err instanceof ServiceUnavailableError
        ) {
          throw err;
        }
        if (err?.statusCode) {
          throw err;
        }
        throw new BadGatewayError(
          `Edge TTS synthesis failed for language '${language_code}': ${err?.message || "unknown error"}`
        );
      }
    },

    synthesizeStream({
      text,
      language_code,
      voice = null,
      gender = null,
      output_format = "mp3",
    }) {
      const resolvedVoice = resolveEdgeVoice({ language_code, voice, gender });
      const textToSpeak = sanitizeTextForSpeech(text);

      return {
        stream: streamFn({
          text: textToSpeak,
          voice: resolvedVoice,
          lang: language_code,
          timeoutMs,
        }),
        voice: resolvedVoice,
        languageCode: language_code,
        contentType: "audio/mpeg",
        filename: `medikiosk-speech.${output_format || "mp3"}`,
      };
    },
  };
}
