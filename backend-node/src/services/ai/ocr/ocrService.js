import path from "node:path";
import { config } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import {
  BadGatewayError,
  BadRequestError,
  ServiceUnavailableError,
} from "../../../utils/errors.js";
import { checkServiceHealth, requestJson } from "../httpClient.js";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const ALLOWED_DOCUMENT_TYPES = new Set([
  "prescription",
  "lab_report",
  "discharge_summary",
  "imaging_report",
  "unknown",
]);

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

const SUPPORTED_MIME_TYPES = new Set(Object.values(MIME_BY_EXT));

const CLINICAL_OCR_PROMPT = `You are a clinical document OCR and structured extraction engine.
Carefully read the attached medical document (printed or handwritten image/PDF).
Rules:
1. Extract ONLY facts explicitly visible in the document. Do NOT diagnose, infer, or invent values.
2. Preserve exact numbers, units, reference ranges, medication dosages, and dates.
3. Classify document_type as one of: "prescription", "lab_report", "discharge_summary", "imaging_report", "unknown".
4. Return ONLY valid JSON matching this exact schema:
{
  "text": "full transcribed text preserving line breaks",
  "document_type": "prescription | lab_report | discharge_summary | imaging_report | unknown",
  "classification_confidence": 0.0,
  "confidence": 0.0,
  "page_count": 1,
  "clinical_entities": {
    "patient_info": { "name": null, "age": null, "gender": null },
    "diagnoses": [],
    "medications": [
      { "name": "", "dosage": null, "route": null, "frequency": null, "duration": null }
    ],
    "laboratory_results": [
      { "name": "", "value": "", "unit": null, "reference_range": null, "status": null, "abnormal": false }
    ],
    "procedures": [],
    "dates": []
  }
}
If the document contains no readable medical text, return "text": "", empty arrays, and "document_type": "unknown".`;

function normalizeConfidence(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(1, num));
}

function resolveMimeType(filename, mimetype) {
  const cleanMime = String(mimetype || "").split(";")[0].trim().toLowerCase();
  if (SUPPORTED_MIME_TYPES.has(cleanMime)) {
    return cleanMime;
  }
  const ext = path.extname(String(filename || "")).toLowerCase();
  return MIME_BY_EXT[ext] || null;
}

function extractJsonText(candidateText) {
  const raw = String(candidateText || "").trim();
  if (!raw) return "";
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    return fenced[1].trim();
  }
  return raw;
}

function normalizeGeminiPayload(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BadGatewayError("Gemini Vision OCR returned an invalid JSON structure.");
  }

  const rawDocType = String(parsed.document_type || "unknown").trim().toLowerCase();
  const documentType = ALLOWED_DOCUMENT_TYPES.has(rawDocType)
    ? rawDocType
    : "unknown";

  const rawEntities =
    parsed.clinical_entities &&
    typeof parsed.clinical_entities === "object" &&
    !Array.isArray(parsed.clinical_entities)
      ? parsed.clinical_entities
      : {};

  const clinicalEntities = {
    patient_info:
      rawEntities.patient_info && typeof rawEntities.patient_info === "object"
        ? rawEntities.patient_info
        : null,
    diagnoses: Array.isArray(rawEntities.diagnoses) ? rawEntities.diagnoses : [],
    medications: Array.isArray(rawEntities.medications) ? rawEntities.medications : [],
    laboratory_results: Array.isArray(rawEntities.laboratory_results)
      ? rawEntities.laboratory_results
      : [],
    procedures: Array.isArray(rawEntities.procedures) ? rawEntities.procedures : [],
    dates: Array.isArray(rawEntities.dates) ? rawEntities.dates : [],
  };

  const pageCount = Math.max(1, Number.parseInt(parsed.page_count, 10) || 1);
  const pages = Array.isArray(parsed.pages)
    ? parsed.pages
    : Array.from({ length: pageCount }, (_, i) => ({ page: i + 1 }));

  return {
    ocrText: typeof parsed.text === "string" ? parsed.text : "",
    extractedPayload: {
      document_type: documentType,
      classification_confidence: normalizeConfidence(parsed.classification_confidence),
      pages,
      clinical_entities: clinicalEntities,
    },
    confidence: normalizeConfidence(parsed.confidence),
  };
}

export function createOcrService({
  geminiApiKey = config.GEMINI_API_KEY,
  geminiVisionModel = config.GEMINI_VISION_MODEL,
  ocrServiceUrl = config.OCR_SERVICE_URL,
  timeoutMs = config.OCR_TIMEOUT_MS,
  fetchImpl = fetch,
} = {}) {
  const apiKey = String(geminiApiKey || "").trim();
  const model = String(geminiVisionModel || "gemini-2.0-flash").trim();
  const baseUrl = String(ocrServiceUrl || "").replace(/\/+$/, "");

  const hasGemini = Boolean(apiKey && !apiKey.toLowerCase().startsWith("mock"));

  async function processWithGemini({ buffer, filename, mimetype }) {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestError("Uploaded document is empty.");
    }

    const mimeType = resolveMimeType(filename, mimetype);
    if (!mimeType) {
      throw new BadRequestError(
        "Unsupported document format. Allowed formats: JPG, JPEG, PNG, WEBP, PDF."
      );
    }

    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startTime = Date.now();

    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: CLINICAL_OCR_PROMPT },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: Buffer.from(buffer).toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0,
          },
        }),
        signal: controller.signal,
      });

      const durationMs = Date.now() - startTime;
      logger.info(
        { service: "gemini-vision-ocr", model, status: response.status, durationMs },
        "Gemini Vision OCR request completed"
      );

      if (!response.ok) {
        let detail = `Gemini Vision OCR failed with status ${response.status}`;
        try {
          const errBody = await response.json();
          if (errBody?.error?.message) {
            detail = `Gemini Vision OCR error (${response.status}): ${errBody.error.message}`;
          }
        } catch {
          // keep default message
        }
        if (response.status === 429 || response.status === 503) {
          throw new ServiceUnavailableError(detail);
        }
        throw new BadGatewayError(detail);
      }

      const payload = await response.json();
      const rawText =
        payload?.candidates?.[0]?.content?.parts
          ?.map((p) => p?.text || "")
          .join("") || "";

      const jsonText = extractJsonText(rawText);
      if (!jsonText) {
        throw new BadGatewayError("Gemini Vision OCR returned an empty response.");
      }

      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        throw new BadGatewayError("Gemini Vision OCR returned malformed JSON.");
      }

      return normalizeGeminiPayload(parsed);
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new ServiceUnavailableError(
          `Gemini Vision OCR timed out after ${timeoutMs}ms`
        );
      }
      if (
        err instanceof BadRequestError ||
        err instanceof BadGatewayError ||
        err instanceof ServiceUnavailableError
      ) {
        throw err;
      }
      throw new ServiceUnavailableError(
        `Unable to reach Gemini Vision OCR: ${err?.message || "network error"}`
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function processWithHttpMicroservice({ buffer, filename, mimetype }) {
    const form = new FormData();
    const blob = new Blob([buffer], { type: mimetype || "application/octet-stream" });
    form.append("file", blob, filename || "document");

    const result = await requestJson({
      service: "ocr-service",
      url: `${baseUrl}/process`,
      method: "POST",
      body: form,
      timeoutMs,
      retries: 0,
      fetchImpl,
    });

    if (!result || !["success", "no_text"].includes(result.status)) {
      throw new BadGatewayError(result?.error || "OCR processing failed.");
    }

    const rawConfidence =
      result.confidence !== undefined && result.confidence !== null
        ? result.confidence
        : result.ocr_confidence;

    return {
      ocrText: result.text ?? "",
      extractedPayload: {
        document_type: result.document_type ?? null,
        classification_confidence: result.classification_confidence ?? null,
        pages: Array.isArray(result.pages) ? result.pages : [],
        clinical_entities: result.clinical_entities || {},
      },
      confidence: normalizeConfidence(rawConfidence),
    };
  }

  return {
    async processDocument({ buffer, filename, mimetype = "application/octet-stream" }) {
      if (hasGemini) {
        return processWithGemini({ buffer, filename, mimetype });
      }
      if (baseUrl) {
        return processWithHttpMicroservice({ buffer, filename, mimetype });
      }
      throw new ServiceUnavailableError(
        "OCR is not configured. Set GEMINI_API_KEY (recommended) or OCR_SERVICE_URL."
      );
    },

    health() {
      if (hasGemini) {
        return Promise.resolve({
          status: "ok",
          provider: "gemini",
          model,
        });
      }
      if (baseUrl) {
        return checkServiceHealth({
          service: "ocr-service",
          url: `${baseUrl}/health`,
          fetchImpl,
        });
      }
      return Promise.resolve({ status: "unconfigured" });
    },
  };
}
