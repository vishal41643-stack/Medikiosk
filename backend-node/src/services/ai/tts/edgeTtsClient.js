import { EdgeTTS } from "node-edge-tts";
import {
  BadGatewayError,
  BadRequestError,
  ServiceUnavailableError,
} from "../../../utils/errors.js";

export const EDGE_TTS_PROVIDER_NAME = "edge_tts";
const OUTPUT_FORMAT_AUDIO = "audio-24khz-48kbitrate-mono-mp3";

export const LANGUAGE_VOICE_MAP = Object.freeze({
  "hi-IN": Object.freeze({
    female: "hi-IN-SwaraNeural",
    male: "hi-IN-MadhurNeural",
  }),
  "en-IN": Object.freeze({
    female: "en-IN-NeerjaNeural",
    male: "en-IN-PrabhatNeural",
  }),
  "mr-IN": Object.freeze({
    female: "mr-IN-AarohiNeural",
    male: "mr-IN-ManoharNeural",
  }),
  "bn-IN": Object.freeze({
    female: "bn-IN-TanishaaNeural",
    male: "bn-IN-BashkarNeural",
  }),
});

/**
 * Strip emojis, navigation arrows, UI symbols, and countdown timer strings
 * so Edge TTS does not speak icons or countdown numbers.
 * Mirrors `backend/ai/tts/edge_tts.py::sanitize_text_for_speech`.
 */
export function sanitizeTextForSpeech(text) {
  if (!text) {
    return "";
  }

  let cleaned = String(text);

  cleaned = cleaned.replace(
    /[\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f→←↑↓↔↕↖↗↘↙⇒⇐⇑⇓➜➔➤►◄▶◀›‹»«]/g,
    ""
  );

  cleaned = cleaned.replace(
    /[\u{10000}-\u{10ffff}\u2600-\u26ff\u2700-\u27bf\ufe0e\ufe0f\u200d]/gu,
    ""
  );

  cleaned = cleaned.replace(/[•●○★☆✓✔✕✖✗]/g, "");

  cleaned = cleaned.replace(
    /\(\s*\d+\s*(?:s|sec|secs|seconds?|सेकंड|सेकण्ड)\s*\)/gi,
    ""
  );
  cleaned = cleaned.replace(/(?:^|\s)\d+\s*(?:s|sec|secs)\b/gi, "");

  cleaned = cleaned.replace(/^[\s+ॐ~#*^|\\/<>\-_–—]+/, "");
  cleaned = cleaned.replace(/[\s+ॐ~#*^|\\/<>\-_–—]+$/, "");

  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned || String(text);
}

export function resolveEdgeVoice({ language_code, voice = null, gender = null }) {
  if (voice) {
    return String(voice);
  }
  const voicesForLanguage = LANGUAGE_VOICE_MAP[language_code];
  if (!voicesForLanguage) {
    const supported = Object.keys(LANGUAGE_VOICE_MAP).sort();
    throw new BadRequestError(
      `Edge TTS provider has no voice mapping for language '${language_code}'. Supported: ${supported.join(", ")}`
    );
  }
  const selectedGender = gender === "male" ? "male" : "female";
  return voicesForLanguage[selectedGender];
}

function mapEdgeError(err, timeoutMs) {
  const msg = String(err?.message || "unknown error");
  if (/timed?\s*out/i.test(msg)) {
    return new ServiceUnavailableError(
      `Edge TTS request timed out after ${timeoutMs}ms`
    );
  }
  return new BadGatewayError(`Edge TTS synthesis failed: ${msg}`);
}

/**
 * Stream MP3 audio chunks directly from `node-edge-tts` (`Sec-MS-GEC` v2).
 * Stopping consumption early cleanly terminates the upstream WebSocket.
 */
export async function* streamEdgeAudio({
  text,
  voice,
  lang = "en-IN",
  timeoutMs = 30000,
}) {
  const tts = new EdgeTTS({
    voice,
    lang,
    outputFormat: OUTPUT_FORMAT_AUDIO,
    saveSubtitles: false,
    timeout: timeoutMs,
  });

  let emittedAudio = false;
  try {
    for await (const chunk of tts.streamAudio(text)) {
      if (Buffer.isBuffer(chunk) && chunk.length > 0) {
        emittedAudio = true;
        yield chunk;
      }
    }
  } catch (err) {
    throw mapEdgeError(err, timeoutMs);
  }

  if (!emittedAudio) {
    throw new BadGatewayError("Edge TTS returned empty audio stream");
  }
}

/**
 * Buffered Edge TTS synthesizer (used when a single Buffer is required).
 */
export async function synthesizeWithEdgeWs(options) {
  const chunks = [];
  for await (const chunk of streamEdgeAudio(options)) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
