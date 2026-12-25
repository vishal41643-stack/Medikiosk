import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { seedDefaultDoctors } from "../prisma/seed.js";
import { createApp } from "../src/app.js";
import { config } from "../src/config/env.js";
import { ServiceUnavailableError } from "../src/utils/errors.js";
import { createMockPrisma } from "./helpers/mockPrisma.js";

function createFakeAiGateway(options = {}) {
  return {
    sarvam: {
      async transcribeAudio() {
        return {
          text: "I have chest tightness",
          transcript: "I have chest tightness",
          language: "en",
          language_code: "en-IN",
          provider: "mock",
          duration_ms: 1200,
          confidence: 0.95,
          request_id: null,
        };
      },
    },
    tts: {
      async synthesize({ output_format = "mp3" }) {
        return {
          audioBuffer: Buffer.from("ID3mockaudio"),
          contentType: "audio/mpeg",
          filename: `speech.${output_format}`,
        };
      },
    },
    ocr: {
      async processDocument() {
        if (options.failOcr) {
          throw new ServiceUnavailableError("OCR service unreachable");
        }
        return {
          ocrText: "CBC Report\nHemoglobin 13.8",
          extractedPayload: {
            document_type: "lab_report",
            classification_confidence: 0.95,
            pages: [{ page: 1 }],
            clinical_entities: {
              lab_tests: ["Hemoglobin 13.8"],
              dates: ["2025-02-01"],
            },
          },
          confidence: 0.92,
        };
      },
    },
    semantic: {
      async predictRedFlag() {
        return { detected: false, category: null, score: 0.1 };
      },
    },
    conversation: {
      async startConversation({ complaint, language, mode }) {
        return {
          complaint: complaint.includes("chest") ? "chest_pain" : "fever",
          mode,
          completed: false,
          question: {
            id: "q_onset",
            field_id: "onset",
            question: "When did this start?",
            language,
            answer_type: "text",
            options: [],
            priority: 1,
          },
          state: {
            complaint: complaint.includes("chest") ? "chest_pain" : "fever",
            language,
            mode,
            turns: [],
            answers: [],
            clinical_fields: {},
          },
        };
      },
      async submitAnswer({ state, field_id, answer }) {
        const isRedFlag = String(answer).toLowerCase().includes("radiating");
        return {
          next_question: null,
          completed: true,
          red_flag: isRedFlag
            ? {
                detected: true,
                category: "chest_pain",
                matched_pattern: "radiating chest pain",
                flag_id: "RF_CHEST_PAIN",
                priority: "high",
                matched_fields: [field_id],
                matched_text: String(answer),
                explanation: "Emergency cardiac red flag detected",
              }
            : null,
          state: {
            ...state,
            answers: [...(state.answers || []), { field_id, value: answer }],
          },
        };
      },
      async getNextQuestion({ state }) {
        return {
          question: null,
          completed: true,
          state,
        };
      },
    },
    summary: {
      async generateSummary({ sessionId, responses, documents }) {
        return {
          case_sheet: {
            summary: {
              sections: {
                chief_complaints: responses.slice(0, 1),
                history_of_present_illness: responses,
                relevant_symptoms: [],
                medical_history: [],
                medication_history: [],
                allergies: [],
                investigations: [],
                document_derived_findings: documents.map((d) => d.extractedData),
                timeline: [],
                red_flags: [
                  {
                    flag_id: "RF_CHEST_PAIN",
                    category: "chest_pain",
                    priority: "high",
                    evidence: [{ text: "chest pain radiating to left arm" }],
                  },
                ],
                relevant_negatives: [],
                other: {},
              },
              conflicts: {},
              provenance: {},
              verification_status: "needs_review",
            },
            verification: [],
            physician_verified: false,
            verification_note: null,
          },
          session_id: sessionId,
        };
      },
      async buildTimeline({ sessionId, documents }) {
        return {
          session_id: sessionId,
          document_count: documents.length,
          event_count: documents.length,
          events: documents.map((d) => ({
            document_id: d.id,
            filename: d.filename,
            event_date: "2025-02-01",
          })),
        };
      },
    },
    async checkAllHealth() {
      return {
        ai_bridge: { status: "ok" },
        ocr_service: { status: "ok" },
        semantic_service: { status: "ok" },
      };
    },
  };
}

function createFakeStorage() {
  const store = new Map();
  return {
    async uploadDocument({ fileBytes, storagePath }) {
      store.set(storagePath, Buffer.from(fileBytes));
      return { path: storagePath };
    },
    async downloadDocument(storagePath) {
      if (!store.has(storagePath)) {
        throw new Error("File not found in storage");
      }
      return store.get(storagePath);
    },
    async deleteDocument(storagePath) {
      store.delete(storagePath);
      return {};
    },
  };
}

describe("MediKiosk End-to-End API Integration Workflow", () => {
  let prisma;
  let app;
  let storageService;

  beforeAll(async () => {
    prisma = createMockPrisma();
    await seedDefaultDoctors(prisma);
    storageService = createFakeStorage();
    app = createApp({
      prisma,
      aiGateway: createFakeAiGateway(),
      storageService,
    });
  });

  it("handles health check, full patient-to-doctor workflow, RBAC isolation, consent revocation & summary approval", async () => {
    // 1. Health & Branding
    const rootRes = await request(app).get("/");
    expect(rootRes.status).toBe(200);
    expect(rootRes.body.message).toContain("MediKiosk");

    const healthRes = await request(app).get("/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe("healthy");
    expect(healthRes.body.service).toBe("medikiosk-backend");

    // 2. Patient Registration + Aadhaar Deduplication
    const p1Res = await request(app).post("/patients/").send({
      name: "Aarav Kumar",
      age: 42,
      gender: "male",
      aadhaar: "123456789012",
    });
    expect(p1Res.status).toBe(200);
    const patient1 = p1Res.body;
    expect(patient1.id).toBeTypeOf("number");

    const p1Dup = await request(app).post("/patients/").send({
      name: "Aarav Kumar",
      age: 42,
      gender: "male",
      aadhaar: "123456789012",
    });
    expect(p1Dup.status).toBe(200);
    expect(p1Dup.body.id).toBe(patient1.id);

    // 3. Create Session & Obtain Opaque Patient Token
    const s1Res = await request(app).post("/sessions/").send({
      patient_id: patient1.id,
    });
    expect(s1Res.status).toBe(200);
    const session1 = s1Res.body;
    const token1 = session1.patient_token;
    expect(token1).toBeTruthy();

    // Verify patient isolation: unauthenticated or cross-patient blocked
    const p2Res = await request(app).post("/patients/").send({
      name: "Meera Nair",
      age: 35,
      gender: "female",
      aadhaar: "987654321098",
    });
    const patient2 = p2Res.body;

    const crossPatientRead = await request(app)
      .get(`/patients/${patient2.id}`)
      .set("X-Patient-Session-Token", token1);
    expect(crossPatientRead.status).toBe(403);

    const ownPatientRead = await request(app)
      .get(`/patients/${patient1.id}`)
      .set("X-Patient-Session-Token", token1);
    expect(ownPatientRead.status).toBe(200);
    expect(ownPatientRead.body.aadhaar).toBe("123456789012");

    // 4. Assign Doctor (Allopathy -> General Medicine Dr. Rajesh Sharma)
    const assignRes = await request(app)
      .put(`/sessions/${session1.id}/assign-doctor?mode=allopathy`)
      .set("X-Patient-Session-Token", token1);
    expect(assignRes.status).toBe(200);
    const assignedDoctorId = assignRes.body.doctor_id;
    expect(assignedDoctorId).toBe(1);

    const docInfoRes = await request(app)
      .get(`/sessions/${session1.id}/doctor`)
      .set("X-Patient-Session-Token", token1);
    expect(docInfoRes.status).toBe(200);
    expect(docInfoRes.body.name).toBe("Dr. Rajesh Sharma");

    // 5. Consent Enforcement: cannot submit responses/uploads before consent
    const preConsentResp = await request(app)
      .post("/responses/")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        question: "Chief complaint",
        answer: "Chest pain",
        input_type: "touch",
      });
    expect(preConsentResp.status).toBe(403);

    const consentRes = await request(app)
      .post("/consents/")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        capture_consent: true,
        sharing_consent: true,
        language: "en",
      });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.capture_consent).toBe(true);

    // 6. ASR + TTS + Stateless Conversation (persists dialogueState & redFlags in PG)
    const asrRes = await request(app)
      .post(`/asr/transcribe?session_id=${session1.id}`)
      .set("X-Patient-Session-Token", token1)
      .attach("file", Buffer.from("RIFF0000WAVE"), "voice.wav");
    expect(asrRes.status).toBe(200);
    expect(asrRes.body.transcript).toBe("I have chest tightness");

    const ttsRes = await request(app)
      .post("/tts/synthesize")
      .send({ text: "Namaste", language_code: "hi-IN" });
    expect(ttsRes.status).toBe(200);
    expect(ttsRes.headers["content-type"]).toContain("audio/mpeg");

    const convStart = await request(app)
      .post("/conversation/start")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        complaint: "chest pain",
        language: "en",
        mode: "allopathy",
      });
    expect(convStart.status).toBe(200);
    expect(convStart.body.question.id).toBe("q_onset");

    // Check PostgreSQL persistence of dialogueState
    const dbSession = await prisma.session.findUnique({
      where: { id: session1.id },
    });
    expect(dbSession.dialogueState).toBeTruthy();

    const convAns = await request(app)
      .post("/conversation/answer")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        field_id: "onset",
        question_id: "q_onset",
        answer: "Chest pain radiating to left arm since morning",
        input_type: "touch",
      });
    expect(convAns.status).toBe(200);
    expect(convAns.body.red_flag.detected).toBe(true);
    expect(prisma._tables.redFlags.length).toBe(1);

    // Save clinical Q&A response
    const respSave = await request(app)
      .post("/responses/")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        question: "Chief complaint",
        answer: "Chest pain radiating to left arm",
        input_type: "touch",
        language: "en",
      });
    expect(respSave.status).toBe(200);

    // 7. Document Upload, OCR Process, Extracted, Timeline, Authenticated File View
    const uploadRes = await request(app)
      .post("/documents/")
      .set("X-Patient-Session-Token", token1)
      .field("patient_id", String(patient1.id))
      .field("session_id", String(session1.id))
      .field("document_type", "lab_report")
      .attach("file", Buffer.from("%PDF-1.4 fake pdf content"), "cbc.pdf");
    expect(uploadRes.status).toBe(200);
    const docId = uploadRes.body.id;

    const procRes = await request(app)
      .post(`/documents/${docId}/process`)
      .set("X-Patient-Session-Token", token1);
    expect(procRes.status).toBe(200);
    expect(procRes.body.processing_status).toBe("completed");
    expect(typeof procRes.body.extracted_data).toBe("string");

    const extractedRes = await request(app)
      .get(`/documents/${docId}/extracted`)
      .set("X-Patient-Session-Token", token1);
    expect(extractedRes.status).toBe(200);
    expect(extractedRes.body.extracted_data.document_type).toBe("lab_report");

    const timelineRes = await request(app)
      .get(`/documents/session/${session1.id}/timeline`)
      .set("X-Patient-Session-Token", token1);
    expect(timelineRes.status).toBe(200);
    expect(timelineRes.body.event_count).toBe(1);

    // 8. Generate Summary
    const sumGen = await request(app)
      .post(`/summaries/session/${session1.id}/generate`)
      .set("X-Patient-Session-Token", token1);
    expect(sumGen.status).toBe(200);
    expect(sumGen.body.status).toBe("draft");
    expect(typeof sumGen.body.content).toBe("string");
    const summaryId = sumGen.body.id;

    // 9. Doctor Login, Cross-Doctor Isolation, Case Review, Authenticated Document File, Accept Summary
    const doc1Login = await request(app)
      .post("/auth/login")
      .type("form")
      .send({ username: "1", password: "doctor123" });
    expect(doc1Login.status).toBe(200);
    const doc1Jwt = doc1Login.body.access_token;

    const doc2Login = await request(app)
      .post("/auth/login")
      .type("form")
      .send({ username: "2", password: "doctor123" });
    expect(doc2Login.status).toBe(200);
    const doc2Jwt = doc2Login.body.access_token;

    // Doctor 2 cannot view Doctor 1's case review
    const crossDocReview = await request(app)
      .get(`/doctors/1/sessions/${session1.id}/review`)
      .set("Authorization", `Bearer ${doc2Jwt}`);
    expect(crossDocReview.status).toBe(403);

    // Doctor 1 can view complete review
    const doc1Review = await request(app)
      .get(`/doctors/1/sessions/${session1.id}/review`)
      .set("Authorization", `Bearer ${doc1Jwt}`);
    expect(doc1Review.status).toBe(200);
    expect(doc1Review.body.patient.id).toBe(patient1.id);
    expect(doc1Review.body.documents.length).toBe(1);
    expect(doc1Review.body.summary.id).toBe(summaryId);

    // Doctor 1 can fetch authenticated document binary
    const fileRes = await request(app)
      .get(`/documents/${docId}/file`)
      .set("Authorization", `Bearer ${doc1Jwt}`);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers["content-type"]).toContain("application/pdf");

    // Unauthenticated document binary access blocked
    const unauthFile = await request(app).get(`/documents/${docId}/file`);
    expect(unauthFile.status).toBe(401);

    // Doctor 1 accepts summary
    const acceptRes = await request(app)
      .put(`/summaries/${summaryId}`)
      .set("Authorization", `Bearer ${doc1Jwt}`)
      .send({ status: "accepted" });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.status).toBe("accepted");

    // 10. Consent Revocation Blocks Further Captures
    const revokeRes = await request(app)
      .put(`/consents/session/${session1.id}/revoke`)
      .set("X-Patient-Session-Token", token1);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.revoked).toBe(true);

    const postRevokeResp = await request(app)
      .post("/responses/")
      .set("X-Patient-Session-Token", token1)
      .send({
        session_id: session1.id,
        question: "Follow up",
        answer: "New note",
        input_type: "touch",
      });
    expect(postRevokeResp.status).toBe(403);

    // 11. Admin Login & Doctor CRUD
    const adminLogin = await request(app)
      .post("/auth/admin/login")
      .type("form")
      .send({
        username: config.ADMIN_USERNAME,
        password: config.ADMIN_PASSWORD,
      });
    expect(adminLogin.status).toBe(200);
    const adminJwt = adminLogin.body.access_token;

    const listPatients = await request(app)
      .get("/patients/")
      .set("Authorization", `Bearer ${adminJwt}`);
    expect(listPatients.status).toBe(200);
    expect(listPatients.body.length).toBe(2);

    // Verify audit logs were written
    expect(prisma._tables.auditLogs.length).toBeGreaterThanOrEqual(8);
  });

  it("handles upstream OCR failure by marking document failed and returning 503", async () => {
    const failApp = createApp({
      prisma,
      aiGateway: createFakeAiGateway({ failOcr: true }),
      storageService,
    });

    const pRes = await request(failApp).post("/patients/").send({
      name: "Test Patient",
      age: 30,
      gender: "female",
      aadhaar: "555566667777",
    });
    const sRes = await request(failApp)
      .post("/sessions/")
      .send({ patient_id: pRes.body.id });
    const token = sRes.body.patient_token;

    await request(failApp)
      .post("/consents/")
      .set("X-Patient-Session-Token", token)
      .send({
        session_id: sRes.body.id,
        capture_consent: true,
        sharing_consent: true,
      });

    const up = await request(failApp)
      .post("/documents/")
      .set("X-Patient-Session-Token", token)
      .field("patient_id", String(pRes.body.id))
      .field("session_id", String(sRes.body.id))
      .field("document_type", "prescription")
      .attach(
        "file",
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]),
        "rx.png"
      );
    expect(up.status).toBe(200);

    const proc = await request(failApp)
      .post(`/documents/${up.body.id}/process`)
      .set("X-Patient-Session-Token", token);

    expect(proc.status).toBe(503);
    const failedDoc = await prisma.document.findUnique({ where: { id: up.body.id } });
    expect(failedDoc.processingStatus).toBe("failed");
  });
});
