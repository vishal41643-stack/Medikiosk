import { normaliseLanguage, QuestionLanguage } from "./questionBank.js";

function normalizeText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.map(normalizeText).join(" ");
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([k, v]) => `${normalizeText(k)} ${normalizeText(v)}`)
      .join(" ");
  }
  return String(value).trim().toLowerCase();
}

function wb(inner) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${inner})(?![\\p{L}\\p{N}_])`, "iu");
}

function isYes(value) {
  const text = normalizeText(value);
  return new Set([
    "yes", "y", "true", "1",
    "haan", "हां", "हाँ", "हो", "होय", "होय्", "হ্যাঁ",
  ]).has(text);
}

function isNo(value) {
  const text = normalizeText(value);
  return new Set([
    "no", "n", "false", "0",
    "nahin", "nahi", "नहीं", "नही", "नाही", "না",
  ]).has(text);
}

function isProductiveCough(value) {
  const text = normalizeText(value);
  return [
    "productive",
    "with mucus",
    "with sputum",
    "mucus",
    "sputum",
    "बलगम",
    "कफ",
    "কফ",
    "कफासह",
  ].some((token) => text.includes(token));
}

function isDryCough(value) {
  const text = normalizeText(value);
  return ["dry", "सूखी", "सूखा", "कोरडा", "শুকনো"].some((token) =>
    text.includes(token)
  );
}

const ENGLISH_WORD_NUMBER =
  "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|" +
  "twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|" +
  "nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)";

const NUMERIC_DURATION_PATTERNS = [
  wb("\\d+(?:\\.\\d+)?\\s*(?:hour|hours|hr|hrs|day|days|week|weeks|month|months|year|years)"),
  wb("\\d+(?:\\.\\d+)?\\s*(?:घंटा|घंटे|दिन|दिनों|हफ्ता|हफ्ते|हफ्तों|सप्ताह|सप्ताहों|महीना|महीने|माह|साल)"),
  wb("\\d+(?:\\.\\d+)?\\s*(?:दिवस|आठवडा|आठवडे|महिना|महिने)"),
  wb("\\d+(?:\\.\\d+)?\\s*(?:দিন|সপ্তাহ|মাস|বছর)"),
];

const WRITTEN_NUMBER_DURATION_PATTERNS = [
  wb(`${ENGLISH_WORD_NUMBER}(?:[- ]${ENGLISH_WORD_NUMBER})?\\s+(?:hour|hours|hr|hrs|day|days|week|weeks|month|months|year|years)`),
  wb("(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|few|couple)\\s+(?:hour|hours|day|days|week|weeks|month|months|year|years)"),
];

const INDIAN_WORD_NUMBER_DURATION_PATTERNS = [
  wb("(?:एक|दो|तीन|चार|पाँच|पाच|छह|छः|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह|पन्द्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस|कई|कुछ|दो-तीन|चार-पाँच)\\s+(?:घंटा|घंटे|घंटों|दिन|दिनों|हफ्ता|हफ्ते|हफ्तों|सप्ताह|सप्ताहों|महीना|महीने|महीनों|माह|साल|सालों|दिवस)"),
  wb("(?:এক|দুই|তিন|চার|পাঁচ|ছয়|ছয়|সাত|আট|নয়|নয়|দশ|কয়েক|কয়েক|কিছু)\\s+(?:দিন|দিনগুলি|সপ্তাহ|মাস|বছর)"),
  wb("(?:एक|दोन|तीन|चार|पाच|सहा|सात|आठ|नऊ|दहा|अकरा|बारा|तेरा|चौदा|पंधरा|सोळा|सतरा|अठरा|एकोणीस|वीस|काही|काही\\s+दिवस|आठवडे|महिने|साल)"),
];

const ROMAN_HINDI_DURATION_PATTERNS = [
  wb("(?:do|teen|char|paanch|chhe|cheh|saat|aath|nau|das|gyarah|barah|pandrah|bees|tees|chaalis|pachaas|saath|sattar|assi|nabbe|sau)\\s+(?:din|dino|dinon|hafta|hafte|hafton|saptah|mahina|mahine|mahino|mahiney|saal|saalon|week|weeks|month|months|year|years)(?:\\s*(?:se|pehle|ago|for|tak))?"),
  wb("(?:kuch|kai|kaafi|bahut)\\s+(?:din|dino|dinon|hafte|hafton|mahine|mahino|saalon)\\s*(?:se|sai|tak)"),
];

const RELATIVE_DURATION_PATTERNS = [
  wb(`(?:\\d+|${ENGLISH_WORD_NUMBER})\\s*(?:day|days|week|weeks|month|months|year|years)\\s*ago`),
  wb("(?:started|began|started\\s+about|began\\s+about)\\s+(?:yesterday|today|this\\s+morning|last\\s+(?:night|week|month|year))"),
  wb(`since\\s+(?:yesterday|today|last\\s+(?:night|week|month|year)|(?:\\d+|${ENGLISH_WORD_NUMBER})\\s*(?:day|days|week|weeks|month|months|year|years))`),
  wb("(?:about\\s+)?(?:a|an|one|few|couple)\\s+(?:day|days|week|weeks|month|months|year|years)\\s+ago"),
  wb(`for\\s+(?:about\\s+)?(?:a|an|the|one|few|couple|${ENGLISH_WORD_NUMBER})\\s*(?:day|days|week|weeks|month|months|year|years|few\\s+days|few\\s+weeks|long\\s+time)`),
  wb("(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|माह|साल)\\s*(?:पहले|से)"),
  wb("\\d+\\s*(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|माह|साल)\\s*(?:पहले|से)"),
  wb("(?:कल|आज|आज सुबह)\\s*(?:से|शुरू)"),
  wb("पिछले\\s+(?:कुछ\\s+दिनों|हफ्ते|कुछ\\s+हफ्तों|महीने|कुछ\\s+महीनों)\\s+से"),
  wb("\\d+\\s*(?:দিন|সপ্তাহ|মাস|বছর)\\s*(?:আগে|ধরে|থেকে)"),
  wb("(?:গতকাল|আজ|আজ\\s+সকাল)\\s*(?:থেকে|শুরু)"),
  wb("গত\\s+(?:কয়েক\\s+দিন|কয়েক\\s+সপ্তাহ|কয়েক\\s+মাস)\\s+ধরে"),
  wb("\\d+\\s*(?:दिवस|आठवडे|महिने|महिना)\\s*(?:पूर्वी|पासून)"),
  wb("(?:काल|आज|आज\\s+सकाळपासून)\\s*(?:पासून|सुरू)"),
  wb("गेल्या\\s+(?:काही\\s+दिवसांपासून|आठवड्यापासून|काही\\s+आठवड्यांपासून|महिन्यापासून)"),
];

const CLEAR_DURATION_PHRASES = [
  "since yesterday",
  "started yesterday",
  "began yesterday",
  "started today",
  "started this morning",
  "since last week",
  "since last month",
  "for a long time",
  "for quite a while",
  "for some time",
  "for a few days",
  "for a few weeks",
  "for several days",
  "for several weeks",
  "for the last few days",
  "for the last few weeks",
  "for the past few days",
  "for the past few weeks",
  "the last few days",
  "the last few weeks",
  "the past few days",
  "the past few weeks",
  "childhood",
  "बचपन से",
  "काफी समय से",
  "कई दिनों से",
  "कई हफ्तों से",
  "काफी दिनों से",
  "बराच वेळ",
  "बर्‍याच दिवसांपासून",
  "काही दिवसांपासून",
  "অনেকদিন ধরে",
  "অনেক দিন ধরে",
  "কয়েকদিন ধরে",
  "কিছুদিন ধরে",
  "दो तीन दिन",
  "दो-तीन दिन",
  "चार पांच दिन",
  "चार-पाँच दिन",
  "कई दिन से",
  "कुछ दिन से",
  "कई दिनों से",
  "कुछ दिनों से",
  "दोन दिवसांपासून",
  "কয়েক দিন ধরে",
  "কিছু দিন ধরে",
];

export function answerEstablishesPersistentDuration(value) {
  const text = normalizeText(value);
  if (!text) return false;

  if (NUMERIC_DURATION_PATTERNS.some((p) => p.test(text))) return true;
  if (WRITTEN_NUMBER_DURATION_PATTERNS.some((p) => p.test(text))) return true;
  if (INDIAN_WORD_NUMBER_DURATION_PATTERNS.some((p) => p.test(text))) return true;
  if (ROMAN_HINDI_DURATION_PATTERNS.some((p) => p.test(text))) return true;
  if (RELATIVE_DURATION_PATTERNS.some((p) => p.test(text))) return true;
  return CLEAR_DURATION_PHRASES.some((phrase) => text.includes(phrase));
}

function shouldSkipDurationAfterOnset(complaint, onsetValue) {
  const complaintId = normalizeText(complaint);
  if (!["cough", "fever", "abdominal_pain"].includes(complaintId)) {
    return false;
  }
  return onsetValue !== null && onsetValue !== undefined && answerEstablishesPersistentDuration(onsetValue);
}

const COMPLAINT_CLINICAL_PATHS = {
  chest_pain: [
    "onset", "location", "character", "duration", "radiation",
    "aggravating_factors", "relieving_factors", "severity", "associated_symptoms",
  ],
  abdominal_pain: [
    "onset", "location", "character", "duration", "radiation",
    "aggravating_factors", "relieving_factors", "severity", "associated_symptoms",
  ],
  headache: [
    "onset", "location", "character", "duration",
    "aggravating_factors", "relieving_factors", "severity", "associated_symptoms",
  ],
  cough: [
    "onset", "duration", "severity", "nature", "sputum",
    "sputum_characteristics", "blood_presence", "fever",
    "nocturnal_sweating", "dyspnea_grade", "associated_symptoms", "aggravating_factors",
  ],
};

export class AdaptiveQuestioning {
  constructor({ ontology, questionBank, dialogueState, fieldProvider = null }) {
    this.ontology = ontology;
    this.questionBank = questionBank;
    this.dialogueState = dialogueState;
    this.fieldProvider = fieldProvider;
  }

  getNextQuestion({ complaint = null, language = null } = {}) {
    const resolvedComplaint = complaint ?? this.dialogueState?.complaint;
    if (!resolvedComplaint) {
      return { question: null, reason: "unknown_or_missing_complaint", field_id: null, skipped_fields: [] };
    }

    const selectedLanguage = language ? normaliseLanguage(language) : QuestionLanguage.ENGLISH;
    let fields = this._getRelevantFields(resolvedComplaint);
    fields = this._orderFieldsForComplaint(resolvedComplaint, fields);

    if (fields.length === 0) {
      return { question: null, reason: "no_applicable_ontology_fields", field_id: null, skipped_fields: [] };
    }

    const collected = new Set(
      this.dialogueState.collectedFields().map((f) => normalizeText(f).replace(/ /g, "_"))
    );
    const skipped = [];

    for (const field of fields) {
      const fieldId = typeof field === "string" ? field : field?.identifier ?? field?.field_id ?? null;
      if (!fieldId) continue;

      const normalizedId = normalizeText(fieldId).replace(/ /g, "_");
      if (collected.has(normalizedId)) continue;

      const decision = this._evaluateBuiltinBranch(resolvedComplaint, fieldId);
      if (decision && !decision.applicable) {
        skipped.push(fieldId);
        continue;
      }

      const question = this._getQuestionForField(resolvedComplaint, field, selectedLanguage);
      if (!question) continue;

      let reason = decision?.reason ?? "next_missing_field";
      if (skipped.length > 0 && reason === "next_missing_field") {
        reason = "branch_skip_then_next";
      }

      return {
        question,
        reason,
        field_id: fieldId,
        skipped_fields: skipped,
      };
    }

    return {
      question: null,
      reason: skipped.length > 0 ? "all_remaining_fields_inapplicable" : "no_available_question",
      field_id: null,
      skipped_fields: skipped,
    };
  }

  _getFieldValue(fieldId) {
    const entry = this.dialogueState?.clinical_fields?.[fieldId];
    return entry ? entry.value : null;
  }

  _evaluateBuiltinBranch(complaint, fieldId) {
    const complaintValue = normalizeText(complaint).replace(/ /g, "_");

    if (fieldId === "duration") {
      const onset = this._getFieldValue("onset");
      if (shouldSkipDurationAfterOnset(complaintValue, onset)) {
        return { applicable: false, reason: "duration_already_established_by_onset" };
      }
    }

    if (complaintValue === "cough") {
      const nature = this._getFieldValue("nature");
      const sputum = this._getFieldValue("sputum");

      if (fieldId === "sputum") {
        if (nature !== null && nature !== undefined) {
          if (isDryCough(nature)) {
            return { applicable: false, reason: "cough_nature_dry" };
          }
          if (isProductiveCough(nature)) {
            return {
              applicable: false,
              reason: "cough_nature_productive_already_establishes_sputum",
            };
          }
        }
        return { applicable: true, reason: "next_missing_field" };
      }

      if (fieldId === "sputum_characteristics") {
        if (nature !== null && nature !== undefined) {
          if (isProductiveCough(nature)) {
            return { applicable: true, reason: "cough_productive_branch" };
          }
          if (isDryCough(nature)) {
            return { applicable: false, reason: "cough_nature_dry" };
          }
          if (sputum !== null && sputum !== undefined) {
            if (isNo(sputum)) return { applicable: false, reason: "sputum_absent" };
            if (isYes(sputum)) return { applicable: true, reason: "sputum_present_branch" };
          }
        }

        if (sputum !== null && sputum !== undefined) {
          if (isYes(sputum)) return { applicable: true, reason: "sputum_present_branch" };
          if (isNo(sputum)) return { applicable: false, reason: "sputum_absent" };
        }

        return { applicable: true, reason: "next_missing_field" };
      }

      if (["fever", "nocturnal_sweating", "dyspnea_grade"].includes(fieldId)) {
        return { applicable: true, reason: "cough_ps_assessment" };
      }
    }

    if (complaintValue === "fever" && ["cough", "headache"].includes(fieldId)) {
      return { applicable: true, reason: "associated_symptom_screen" };
    }

    if (["chest_pain", "abdominal_pain", "headache"].includes(complaintValue)) {
      return { applicable: true, reason: "structured_hpi_path" };
    }

    return null;
  }

  _getRelevantFields(complaint) {
    if (this.fieldProvider && Array.isArray(this.fieldProvider.fields)) {
      return [...this.fieldProvider.fields];
    }

    const complaintOnt = this.ontology.get(complaint);
    const complaintFields = [...complaintOnt.fields];
    const existingIds = new Set(
      complaintFields.map((f) => normalizeText(f.identifier).replace(/ /g, "_"))
    );

    const generalFields = this.ontology.getGeneralHistoryFields();
    for (const gf of generalFields) {
      const norm = normalizeText(gf.identifier).replace(/ /g, "_");
      if (!existingIds.has(norm)) {
        complaintFields.push(gf);
      }
    }

    return complaintFields;
  }

  _orderFieldsForComplaint(complaint, fields) {
    const complaintId = normalizeText(complaint).replace(/ /g, "_");
    const path = COMPLAINT_CLINICAL_PATHS[complaintId];
    if (!path) return [...fields];

    const byId = new Map();
    for (const field of fields) {
      const id = typeof field === "string" ? field : field?.identifier ?? field?.field_id;
      if (!id) continue;
      const norm = normalizeText(id).replace(/ /g, "_");
      if (!byId.has(norm)) byId.set(norm, []);
      byId.get(norm).push(field);
    }

    const ordered = [];
    const used = new Set();

    for (const identifier of path) {
      for (const field of byId.get(identifier) ?? []) {
        if (!used.has(field)) {
          ordered.push(field);
          used.add(field);
        }
      }
    }

    for (const field of fields) {
      if (!used.has(field)) {
        ordered.push(field);
        used.add(field);
      }
    }

    return ordered;
  }

  _getQuestionForField(complaint, field, language) {
    const fieldId = typeof field === "string" ? field : field?.identifier ?? field?.field_id;
    if (!fieldId) return null;

    const candidates = this.questionBank.getQuestionsForField(complaint, field, { language });
    if (!Array.isArray(candidates) || candidates.length === 0) {
      return null;
    }

    const exact = candidates.find((q) => q.language === language);
    if (exact) return exact;

    const neutral = candidates.find((q) => !q.language);
    if (neutral) return neutral;

    return candidates[0];
  }
}
