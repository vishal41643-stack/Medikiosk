import { describe, expect, it } from "vitest";
import { createAiGateway } from "../src/services/ai/aiGateway.js";
import {
  BadGatewayError,
  BadRequestError,
  ServiceUnavailableError,
} from "../src/utils/errors.js";

describe("Node.js AI Integration Layer", () => {
  it("calls live Sarvam STT REST API when non-mock API key is set and keeps key server-side", async () => {
    let capturedUrl = null;
    let capturedHeaders = null;

    const fakeFetch = async (url, init) => {
      capturedUrl = url;
      capturedHeaders = init.headers;
      return new Response(
        JSON.stringify({
          transcript: "mujhe do din se bukhar hai",
          language_code: "hi-IN",
          request_id: "req-123",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const gateway = createAiGateway({
      fetchImpl: fakeFetch,
      sarvam: { sarvamApiKey: "sk_live_secret_test_key" },
    });

    const result = await gateway.sarvam.transcribeAudio({
      buffer: Buffer.from("RIFF0000WAVE"),
      originalname: "voice.wav",
      mimetype: "audio/wav",
    });

    expect(capturedUrl).toBe("https://api.sarvam.ai/speech-to-text");
    expect(capturedHeaders["api-subscription-key"]).toBe("sk_live_secret_test_key");
    expect(result.transcript).toBe("mujhe do din se bukhar hai");
    expect(result.provider).toBe("sarvam");
  });

  it("falls back to in-process MockASRProvider when SARVAM_API_KEY is mock or empty", async () => {
    const gateway = createAiGateway({
      sarvam: { sarvamApiKey: "mock-dev-key" },
    });

    const result = await gateway.sarvam.transcribeAudio({
      buffer: Buffer.from("RIFF"),
      originalname: "sample.wav",
      mimetype: "audio/wav",
    });

    expect(result.provider).toBe("mock");
    expect(result.transcript).toBe("mujhe do din se bukhar hai");
  });

  it("handles AI service timeouts cleanly as ServiceUnavailableError (503)", async () => {
    const abortingFetch = (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });

    const gateway = createAiGateway({
      fetchImpl: abortingFetch,
      sarvam: { sarvamApiKey: "sk_live_secret_test_key", timeoutMs: 25 },
    });

    await expect(
      gateway.sarvam.transcribeAudio({
        buffer: Buffer.from("RIFF"),
        originalname: "sample.wav",
        mimetype: "audio/wav",
      })
    ).rejects.toThrow(ServiceUnavailableError);
  });

  it("normalizes HTTP OCR microservice fallback output and flags upstream errors as BadGatewayError (502)", async () => {
    const okFetch = async () =>
      new Response(
        JSON.stringify({
          status: "success",
          text: "Hemoglobin 13.5 g/dL",
          document_type: "lab_report",
          classification_confidence: 0.94,
          confidence: 0.91,
          pages: [{ page: 1 }],
          clinical_entities: { lab_tests: ["Hemoglobin"], dates: ["2025-01-10"] },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const gateway = createAiGateway({
      ocr: { geminiApiKey: "", ocrServiceUrl: "http://ocr.local", fetchImpl: okFetch },
    });

    const out = await gateway.ocr.processDocument({
      buffer: Buffer.from("fakeimg"),
      filename: "cbc.png",
      mimetype: "image/png",
    });

    expect(out.ocrText).toBe("Hemoglobin 13.5 g/dL");
    expect(out.confidence).toBe(0.91);
    expect(out.extractedPayload.clinical_entities.dates).toEqual(["2025-01-10"]);

    const failFetch = async () =>
      new Response(JSON.stringify({ status: "error", error: "Corrupt PDF" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    const failGateway = createAiGateway({
      ocr: { geminiApiKey: "", ocrServiceUrl: "http://ocr.local", fetchImpl: failFetch },
    });

    await expect(
      failGateway.ocr.processDocument({
        buffer: Buffer.from("bad"),
        filename: "bad.pdf",
      })
    ).rejects.toThrow(BadGatewayError);
  });

  it("queries HTTP semantic microservice fallback and returns health breakdown", async () => {
    const fakeFetch = async (url) => {
      if (url.endsWith("/health")) {
        return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
      }
      if (url.endsWith("/predict")) {
        return new Response(
          JSON.stringify({
            detected: true,
            category: "cardiac",
            score: 0.88,
            matched_text: "severe chest pressure",
            explanation: "Matched cardiac emergency anchor",
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 404 });
    };

    const gateway = createAiGateway({
      fetchImpl: fakeFetch,
      ocr: { geminiApiKey: "", ocrServiceUrl: "http://ocr.local" },
      semantic: { geminiApiKey: "", semanticServiceUrl: "http://semantic.local" },
    });

    const sem = await gateway.semantic.predictRedFlag("chest pressure");
    expect(sem.detected).toBe(true);
    expect(sem.score).toBe(0.88);

    const health = await gateway.checkAllHealth();
    expect(health.in_process_ai.status).toBe("ok");
    expect(health.ocr_service.status).toBe("ok");
    expect(health.semantic_service.status).toBe("ok");
  });

  it("processes documents via Gemini Vision OCR with server-side key header and strict JSON contract", async () => {
    let capturedUrl = null;
    let capturedHeaders = null;
    let capturedBody = null;

    const fakeGeminiFetch = async (url, init) => {
      capturedUrl = url;
      capturedHeaders = init.headers;
      capturedBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      text: "Rx Tab Paracetamol 500mg BD",
                      document_type: "prescription",
                      classification_confidence: 0.96,
                      confidence: 0.93,
                      page_count: 1,
                      clinical_entities: {
                        patient_info: { name: "Test Patient", age: 30, gender: "male" },
                        diagnoses: ["Viral fever"],
                        medications: [
                          { name: "Paracetamol", dosage: "500mg", route: "oral", frequency: "BD", duration: "3 days" },
                        ],
                        laboratory_results: [],
                        procedures: [],
                        dates: ["2026-01-15"],
                      },
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const gateway = createAiGateway({
      ocr: {
        geminiApiKey: "AIza_test_secret_key",
        geminiVisionModel: "gemini-2.0-flash",
        fetchImpl: fakeGeminiFetch,
      },
    });

    const out = await gateway.ocr.processDocument({
      buffer: Buffer.from("fake-jpeg-bytes"),
      filename: "rx.jpg",
      mimetype: "image/jpeg",
    });

    expect(capturedUrl).toContain("gemini-2.0-flash:generateContent");
    expect(capturedUrl).not.toContain("AIza_test_secret_key");
    expect(capturedHeaders["x-goog-api-key"]).toBe("AIza_test_secret_key");
    expect(capturedBody.contents[0].parts[1].inline_data.mime_type).toBe("image/jpeg");
    expect(out.ocrText).toBe("Rx Tab Paracetamol 500mg BD");
    expect(out.extractedPayload.document_type).toBe("prescription");
    expect(out.extractedPayload.clinical_entities.medications).toHaveLength(1);
    expect(out.extractedPayload.clinical_entities.dates).toEqual(["2026-01-15"]);

    await expect(
      gateway.ocr.processDocument({
        buffer: Buffer.from("bad"),
        filename: "notes.txt",
        mimetype: "text/plain",
      })
    ).rejects.toThrow(BadRequestError);

    const malformedGateway = createAiGateway({
      ocr: {
        geminiApiKey: "AIza_test_secret_key",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "not-json" }] } }],
            }),
            { status: 200 }
          ),
      },
    });

    await expect(
      malformedGateway.ocr.processDocument({
        buffer: Buffer.from("img"),
        filename: "rx.png",
        mimetype: "image/png",
      })
    ).rejects.toThrow(BadGatewayError);
  });

  it("detects semantic red flags via Gemini Embeddings with cached anchors and negation guards", async () => {
    let batchCalls = 0;
    let queryCalls = 0;

    const fakeEmbedFetch = async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.includes(":batchEmbedContents")) {
        batchCalls += 1;
        const embeddings = body.requests.map((req) => {
          const text = req.content.parts[0].text.toLowerCase();
          if (text.includes("chest") || text.includes("seene")) {
            return { values: [1, 0, 0] };
          }
          return { values: [0, 1, 0] };
        });
        return new Response(JSON.stringify({ embeddings }), { status: 200 });
      }
      if (url.includes(":embedContent")) {
        queryCalls += 1;
        const text = body.content.parts[0].text.toLowerCase();
        const values = text.includes("chest") ? [0.98, 0.1, 0] : [0, 0, 1];
        return new Response(JSON.stringify({ embedding: { values } }), {
          status: 200,
        });
      }
      return new Response("{}", { status: 404 });
    };

    const gateway = createAiGateway({
      ocr: { geminiApiKey: "AIza_test_secret_key" },
      semantic: {
        geminiApiKey: "AIza_test_secret_key",
        geminiEmbeddingModel: "text-embedding-004",
        threshold: 0.72,
        fetchImpl: fakeEmbedFetch,
      },
    });

    // Denied category must NOT trigger any API call.
    const negated = await gateway.semantic.predictRedFlag("I have no chest pain");
    expect(negated.detected).toBe(false);
    expect(batchCalls).toBe(0);
    expect(queryCalls).toBe(0);

    // Unrelated text must NOT trigger any API call.
    const unrelated = await gateway.semantic.predictRedFlag("I have mild cold");
    expect(unrelated.detected).toBe(false);
    expect(batchCalls).toBe(0);
    expect(queryCalls).toBe(0);

    // Relevant positive text matches chest pain anchor & caches anchor batches.
    const hit1 = await gateway.semantic.predictRedFlag("My chest feels very tight and heavy");
    expect(hit1.detected).toBe(true);
    expect(hit1.category).toBe("severe_chest_pain");
    expect(hit1.score).toBeGreaterThanOrEqual(0.72);
    const initialBatchCalls = batchCalls;
    expect(initialBatchCalls).toBe(2);
    expect(queryCalls).toBe(1);

    // Second query reuses cached anchor embeddings (no extra batch calls).
    const hit2 = await gateway.semantic.predictRedFlag("Severe chest heaviness");
    expect(hit2.detected).toBe(true);
    expect(batchCalls).toBe(initialBatchCalls);
    expect(queryCalls).toBe(2);

    const health = await gateway.checkAllHealth();
    expect(health.ocr_service.provider).toBe("gemini");
    expect(health.semantic_service.provider).toBe("gemini");
    expect(health.semantic_service.anchors_cached).toBe(true);
  });
});
