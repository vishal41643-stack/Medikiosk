import { describe, expect, it } from "vitest";
import { createAiGateway } from "../src/services/ai/aiGateway.js";
import { RedFlagDetector } from "../src/services/ai/conversation/redFlags.js";
import { resolveComplaint } from "../src/services/ai/conversation/questionBank.js";
import {
  resolveEdgeVoice,
  sanitizeTextForSpeech,
} from "../src/services/ai/tts/edgeTtsClient.js";

describe("In-process Node.js AI Modules (Parity with Python AI)", () => {
  it("resolves multilingual complaints and runs stateless allopathy conversation with red flags", async () => {
    expect(resolveComplaint("bukhar")).toBe("fever");
    expect(resolveComplaint("सीने में दर्द")).toBe("chest_pain");
    expect(resolveComplaint("खांसी")).toBe("cough");
    expect(resolveComplaint("अन्य")).toBe("fever");

    const gateway = createAiGateway({
      semantic: { semanticServiceUrl: "" },
    });

    const start = await gateway.conversation.startConversation({
      complaint: "chest pain",
      language: "en",
      mode: "allopathy",
    });

    expect(start.complaint).toBe("chest_pain");
    expect(start.question).toBeTruthy();
    expect(start.completed).toBe(false);

    const q = start.question;
    const ans = await gateway.conversation.submitAnswer({
      state: start.state,
      field_id: q.field_id,
      question_id: q.id,
      answer: "I have severe chest pain radiating to left arm",
      input_type: "touch",
    });

    expect(ans.red_flag).toBeTruthy();
    expect(ans.red_flag.detected).toBe(true);
    expect(ans.red_flag.category).toBe("severe_chest_pain");
    expect(ans.state.turns).toHaveLength(1);

    const next = await gateway.conversation.getNextQuestion({ state: ans.state });
    expect(next.question).toBeTruthy();
    expect(next.question.field_id).toBe("location");
  });

  it("skips redundant duration after explicit onset for fever/cough/abdominal_pain, but keeps it for chest_pain", async () => {
    const gateway = createAiGateway({ semantic: { semanticServiceUrl: "" } });

    const feverStart = await gateway.conversation.startConversation({
      complaint: "fever",
      language: "en",
      mode: "allopathy",
    });
    const feverAns = await gateway.conversation.submitAnswer({
      state: feverStart.state,
      field_id: "onset",
      question_id: feverStart.question.id,
      answer: "3 days ago",
      input_type: "touch",
    });
    expect(feverAns.next_question.field_id).toBe("severity");

    const chestStart = await gateway.conversation.startConversation({
      complaint: "chest pain",
      language: "en",
      mode: "allopathy",
    });
    let st = chestStart.state;
    for (const [fid, val] of [
      ["onset", "5 days ago"],
      ["location", "center"],
      ["character", "Pressure"],
    ]) {
      const res = await gateway.conversation.submitAnswer({
        state: st,
        field_id: fid,
        answer: val,
        input_type: "touch",
      });
      st = res.state;
      if (fid === "character") {
        expect(res.next_question.field_id).toBe("duration");
      }
    }
  });

  it("handles cough sputum adaptive branching cleanly", async () => {
    const gateway = createAiGateway({ semantic: { semanticServiceUrl: "" } });

    const start = await gateway.conversation.startConversation({
      complaint: "cough",
      language: "en",
      mode: "allopathy",
    });
    let st = start.state;
    st = (
      await gateway.conversation.submitAnswer({
        state: st,
        field_id: "onset",
        answer: "4 days ago",
      })
    ).state;
    st = (
      await gateway.conversation.submitAnswer({
        state: st,
        field_id: "severity",
        answer: "5",
      })
    ).state;
    const dryRes = await gateway.conversation.submitAnswer({
      state: st,
      field_id: "nature",
      answer: "Dry",
    });
    expect(dryRes.next_question.field_id).toBe("blood_presence");
  });

  it("runs multilingual AYUSH conversation flow", async () => {
    const gateway = createAiGateway({ semantic: { semanticServiceUrl: "" } });

    const start = await gateway.conversation.startConversation({
      complaint: "fever",
      language: "hi",
      mode: "ayush",
    });

    expect(start.mode).toBe("ayush");
    expect(start.question.language).toBe("hi");

    const ans = await gateway.conversation.submitAnswer({
      state: start.state,
      field_id: start.question.field_id,
      question_id: start.question.id,
      answer: "Pitta prakriti",
      input_type: "touch",
    });
    expect(ans.state.ayush_values[start.question.field_id]).toBe("Pitta prakriti");
  });

  it("preserves red-flag negation/third-person guards and Layer-2 semantic fallback", async () => {
    let semanticCalled = false;
    const fakeSemantic = {
      async predictRedFlag(text) {
        semanticCalled = true;
        if (text.includes("crushing pressure")) {
          return {
            detected: true,
            category: "severe_chest_pain",
            score: 0.91,
            matched_text: "crushing pressure in chest",
          };
        }
        return { detected: false };
      },
    };

    const detector = new RedFlagDetector({ semanticService: fakeSemantic });

    const negated = await detector.detect("I do not have severe chest pain");
    expect(negated.detected).toBe(false);

    const movie = await detector.detect("In a movie someone fainted");
    expect(movie.detected).toBe(false);

    const switched = await detector.detect(
      "My brother fainted, but I have severe chest pain"
    );
    expect(switched.detected).toBe(true);
    expect(switched.category).toBe("severe_chest_pain");

    const hindi = await detector.detect("सांस लेने में बहुत दिक्कत हो रही है");
    expect(hindi.detected).toBe(true);
    expect(hindi.category).toBe("severe_breathing_difficulty");

    const semanticHit = await detector.detect("crushing pressure in my chest");
    expect(semanticCalled).toBe(true);
    expect(semanticHit.detected).toBe(true);
    expect(semanticHit.category).toBe("severe_chest_pain");
  });

  it("builds deterministic clinical case sheets and chronological medical timelines", async () => {
    const gateway = createAiGateway({ semantic: { semanticServiceUrl: "" } });

    const payload = {
      sessionId: 10,
      responses: [
        {
          id: 1,
          sessionId: 10,
          question: "Chief complaint",
          answer: "Fever and body ache since 3 days",
          inputType: "touch",
          language: "en",
        },
        {
          id: 2,
          sessionId: 10,
          question: "Are you taking any medicines right now?",
          answer: "Paracetamol 500mg",
          inputType: "touch",
          language: "en",
        },
      ],
      documents: [
        {
          id: 5,
          sessionId: 10,
          filename: "cbc_report.pdf",
          documentType: "lab_report",
          processingStatus: "completed",
          extractedData: {
            document_type: "lab_report",
            clinical_entities: {
              medications: [{ name: "Azithromycin" }],
              dates: ["2025-01-10"],
            },
          },
        },
        {
          id: 6,
          sessionId: 10,
          filename: "older_rx.pdf",
          documentType: "prescription",
          processingStatus: "completed",
          extractedData: {
            clinical_entities: {
              dates: ["15/12/2024"],
            },
          },
        },
      ],
    };

    const { case_sheet: caseSheet } = await gateway.summary.generateSummary(payload);
    expect(caseSheet.physician_verified).toBe(false);
    expect(caseSheet.summary.sections.chief_complaints).toHaveLength(1);
    expect(caseSheet.summary.sections.medication_history).toHaveLength(1);
    expect(caseSheet.summary.sections.document_derived_findings.length).toBeGreaterThanOrEqual(1);

    const timeline = await gateway.summary.buildTimeline({
      sessionId: 10,
      documents: payload.documents,
    });
    expect(timeline.event_count).toBe(2);
    expect(timeline.events[0].date).toBe("15/12/2024");
    expect(timeline.events[1].date).toBe("2025-01-10");
  });

  it("sanitizes TTS text, resolves voices, and synthesizes via injected Edge TTS client", async () => {
    expect(sanitizeTextForSpeech("→ Next question (10s) 🩺")).toBe("Next question");
    expect(resolveEdgeVoice({ language_code: "hi-IN" })).toBe("hi-IN-SwaraNeural");
    expect(resolveEdgeVoice({ language_code: "mr-IN", gender: "male" })).toBe(
      "mr-IN-ManoharNeural"
    );

    const gateway = createAiGateway({
      tts: {
        synthesizeFn: async ({ text, voice }) =>
          Buffer.from(`MP3:${voice}:${text}`),
      },
    });

    const ttsOut = await gateway.tts.synthesize({
      text: "Namaste → (5s)",
      language_code: "hi-IN",
    });

    expect(ttsOut.contentType).toBe("audio/mpeg");
    expect(ttsOut.audioBuffer.toString()).toBe("MP3:hi-IN-SwaraNeural:Namaste");
  });
});
