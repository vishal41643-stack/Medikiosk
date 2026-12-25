import { RedFlagDetector } from "../conversation/redFlags.js";
import { buildCaseSheet } from "./caseSheet.js";
import { mergeSources } from "./merger.js";
import { buildSummaryInput } from "./schemas.js";
import { buildMedicalTimeline, loadExtractedData } from "./timelineService.js";

function isNonEmpty(val) {
  if (val === null || val === undefined || val === "") return false;
  if (Array.isArray(val) && val.length === 0) return false;
  if (
    typeof val === "object" &&
    !Array.isArray(val) &&
    Object.keys(val).length === 0
  ) {
    return false;
  }
  return true;
}

const AYUSH_QUESTION_MATCHERS = [
  ["prakriti", "Prakriti"],
  ["vikriti", "Vikriti"],
  ["sara", "Sara"],
  ["samhanana", "Samhanana"],
  ["pramana", "Pramana"],
  ["satmya", "Satmya"],
  ["sattva", "Sattva"],
  ["ahara shakti", "Ahara Shakti"],
  ["vyayama shakti", "Vyayama Shakti"],
  ["age or vaya", "Vaya"],
  ["usual food and eating pattern", "Ahara - Food Pattern"],
  ["timing and regularity of meals", "Ahara - Meal Timing"],
  ["usual appetite", "Ahara - Appetite"],
  ["foods that the person does not tolerate", "Ahara - Food Tolerance"],
  ["dietary preferences", "Ahara - Dietary Preferences"],
  ["dietary restrictions", "Ahara - Dietary Preferences"],
  ["sleep pattern", "Vihara - Sleep"],
  ["daily physical activity", "Vihara - Physical Activity"],
  ["exercise or physical activity routine", "Vihara - Exercise"],
  ["usual daily routine", "Vihara - Daily Routine"],
  ["stress, workload", "Vihara - Stress / Workload"],
  ["routine-related factors", "Vihara - Stress / Workload"],
];

async function buildConversationData(responses, redFlagDetector) {
  const conversation = {
    history: [],
    history_of_present_illness: [],
    chief_complaints: [],
    symptoms: [],
    medical_history: [],
    medications: [],
    allergies: [],
    investigations: [],
    relevant_negatives: [],
    red_flags: [],
  };

  const redFlagsByCategory = new Map();

  for (const r of responses || []) {
    const question = String(r?.question || "").trim();
    const answer = String(r?.answer || "").trim();
    if (!answer) continue;

    const inputType = r.inputType ?? r.input_type ?? "touch";
    const language = r.language ?? null;

    const item = {
      question,
      answer,
      input_type: inputType,
      language,
    };

    conversation.history.push(item);

    const detectedFlag = await redFlagDetector.detect(answer);
    if (detectedFlag.detected) {
      const category = detectedFlag.flag_id || detectedFlag.category;
      if (category) {
        let existing = redFlagsByCategory.get(category);
        if (!existing) {
          existing = {
            flag_id: category,
            category,
            priority: detectedFlag.priority ?? null,
            evidence: [],
          };
          redFlagsByCategory.set(category, existing);
          conversation.red_flags.push(existing);
        }

        const matchedText = detectedFlag.matched_text || answer;
        const alreadyHasEvidence = existing.evidence.some(
          (e) => e.text === matchedText && e.question === question
        );
        if (!alreadyHasEvidence) {
          existing.evidence.push({
            text: matchedText,
            question,
          });
        }
      }
    }

    const questionLower = question.toLowerCase();

    if (questionLower === "chief complaint") {
      conversation.chief_complaints.push(item);
      continue;
    }

    const isHpi =
      questionLower.includes("current symptoms") ||
      questionLower.includes("present symptoms") ||
      questionLower.includes("how long") ||
      questionLower.includes("since when") ||
      questionLower.includes("duration") ||
      questionLower.includes("associated symptoms") ||
      questionLower.includes("other symptoms") ||
      questionLower.includes("worsen") ||
      questionLower.includes("improve") ||
      questionLower.includes("severity") ||
      questionLower.includes("how severe") ||
      questionLower.includes("pain") ||
      questionLower.includes("symptom") ||
      questionLower.includes("problem") ||
      questionLower.includes("health problem today") ||
      question.includes("समस्या") ||
      question.includes("लक्षण") ||
      question.includes("कितने समय से") ||
      question.includes("कब से");

    if (isHpi) {
      conversation.history_of_present_illness.push(item);
      continue;
    }

    if (
      questionLower.includes("allergy") ||
      questionLower.includes("allergies") ||
      question.includes("एलर्जी")
    ) {
      conversation.allergies.push(item);
      continue;
    }

    if (
      questionLower.includes("medication history") ||
      questionLower.includes("drug history") ||
      questionLower.includes("currently taking") ||
      questionLower.includes("taking any medication") ||
      questionLower.includes("taking any medicines")
    ) {
      conversation.medications.push(item);
      continue;
    }

    if (
      questionLower.includes("investigation") ||
      questionLower.includes("investigations") ||
      questionLower.includes("previous test") ||
      questionLower.includes("previous tests")
    ) {
      conversation.investigations.push(item);
      continue;
    }

    const matchedAyush = AYUSH_QUESTION_MATCHERS.find(([needle]) =>
      questionLower.includes(needle)
    );
    if (matchedAyush) {
      const ayushField = matchedAyush[1];
      if (!conversation[ayushField]) {
        conversation[ayushField] = [];
      }
      conversation[ayushField].push({
        field: ayushField,
        question,
        answer,
        input_type: inputType,
        language,
      });
    }
  }

  return conversation;
}

function buildOcrData(documents = []) {
  const ocr = {
    clinical_entities: [],
    labs: [],
    medications: [],
    allergies: [],
    discharge_findings: [],
    timeline: [],
  };

  for (const doc of documents) {
    const status = doc?.processingStatus ?? doc?.processing_status;
    if (status !== "completed") continue;

    const extracted = loadExtractedData(doc);
    const clinicalEntities = extracted.clinical_entities ?? {};

    if (
      clinicalEntities &&
      typeof clinicalEntities === "object" &&
      !Array.isArray(clinicalEntities)
    ) {
      for (const [key, values] of Object.entries(clinicalEntities)) {
        if (!isNonEmpty(values)) continue;

        if (Array.isArray(values)) {
          for (const value of values) {
            ocr.clinical_entities.push({
              field: key,
              value,
              document_id: doc.id,
              filename: doc.filename,
            });
          }
        } else {
          ocr.clinical_entities.push({
            field: key,
            value: values,
            document_id: doc.id,
            filename: doc.filename,
          });
        }
      }
    } else if (Array.isArray(clinicalEntities)) {
      ocr.clinical_entities.push(...clinicalEntities);
    }

    const fieldMappings = [
      ["medications", "medications"],
      ["allergies", "allergies"],
      ["labs", "labs"],
      ["laboratory_results", "labs"],
      ["discharge_findings", "discharge_findings"],
      ["procedures", "discharge_findings"],
    ];

    for (const [key, target] of fieldMappings) {
      const values = extracted[key];
      if (!isNonEmpty(values)) continue;
      if (Array.isArray(values)) {
        ocr[target].push(...values);
      } else {
        ocr[target].push(values);
      }
    }

    const dates = extracted.dates;
    if (isNonEmpty(dates)) {
      if (Array.isArray(dates)) {
        ocr.timeline.push(...dates);
      } else {
        ocr.timeline.push(dates);
      }
    }
  }

  return ocr;
}

export function createSummaryAiService({ semanticService = null } = {}) {
  const redFlagDetector = new RedFlagDetector({ semanticService });

  return {
    async generateSummary({ sessionId, responses = [], documents = [] }) {
      const completedDocuments = (documents || []).filter(
        (d) => (d?.processingStatus ?? d?.processing_status) === "completed"
      );

      const conversationData = await buildConversationData(
        responses,
        redFlagDetector
      );
      const ocrData = buildOcrData(completedDocuments);
      const timelineResult = buildMedicalTimeline({
        sessionId,
        documents: completedDocuments,
      });

      const summaryInput = buildSummaryInput({
        conversation: conversationData,
        ocr: ocrData,
        timeline: timelineResult.events || [],
      });

      const summaryResult = mergeSources(summaryInput);
      const caseSheet = buildCaseSheet(summaryResult);

      return { case_sheet: caseSheet };
    },

    async buildTimeline({ sessionId, documents = [] }) {
      return buildMedicalTimeline({ sessionId, documents });
    },
  };
}
