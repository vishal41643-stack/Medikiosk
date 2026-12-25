import path from "node:path";

export const MOCK_PROVIDER_NAME = "mock";

export const SAMPLE_HINDI = Object.freeze({
  text: "mujhe do din se bukhar hai",
  language: "hi",
  confidence: 0.95,
  duration_ms: 2500,
});

export const SAMPLE_ENGLISH = Object.freeze({
  text: "I have had a fever for two days",
  language: "en",
  confidence: 0.97,
  duration_ms: 2800,
});

export const SAMPLE_HINGLISH = Object.freeze({
  text: "mujhe do din se fever hai aur sar dard bhi ho raha hai",
  language: "hi-en",
  confidence: 0.9,
  duration_ms: 3200,
});

/**
 * Deterministic offline Mock ASR provider matching Python `MockASRProvider`.
 */
export function createMockAsrProvider({
  transcriptsByFilename = {},
  defaultTranscript = SAMPLE_HINDI,
} = {}) {
  const mapping = new Map(Object.entries(transcriptsByFilename || {}));

  return {
    providerName: MOCK_PROVIDER_NAME,

    transcribe({ originalname = "" } = {}) {
      const filename = path.basename(String(originalname || ""));
      const chosen = mapping.get(filename) ?? defaultTranscript;

      return {
        text: chosen.text,
        transcript: chosen.text,
        language: chosen.language ?? null,
        language_code: chosen.language ?? null,
        confidence: chosen.confidence ?? null,
        provider: MOCK_PROVIDER_NAME,
        request_id: null,
        duration_ms: chosen.duration_ms ?? null,
      };
    },
  };
}
