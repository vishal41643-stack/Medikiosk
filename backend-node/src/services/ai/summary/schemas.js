export const SourceType = Object.freeze({
  CONVERSATION: "conversation",
  OCR: "ocr",
  TIMELINE: "timeline",
});

export const VerificationStatus = Object.freeze({
  UNVERIFIED: "unverified",
  VERIFIED: "verified",
  NEEDS_REVIEW: "needs_review",
});

export const SECTION_ORDER = Object.freeze([
  "chief_complaints",
  "history_of_present_illness",
  "relevant_symptoms",
  "medical_history",
  "medication_history",
  "allergies",
  "investigations",
  "document_derived_findings",
  "timeline",
  "red_flags",
  "relevant_negatives",
  "other",
]);

function isEmptyItem(val) {
  if (val === null || val === undefined || val === "") return true;
  if (Array.isArray(val) && val.length === 0) return true;
  if (
    typeof val === "object" &&
    !Array.isArray(val) &&
    Object.keys(val).length === 0
  ) {
    return true;
  }
  return false;
}

function toItems(value, source, path) {
  if (value === null || value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  const result = [];
  for (const item of list) {
    if (
      item &&
      typeof item === "object" &&
      "value" in item &&
      "provenance" in item &&
      item.provenance?.source
    ) {
      result.push(item);
    } else if (!isEmptyItem(item)) {
      result.push({
        value: item,
        provenance: { source, path: path ?? null, note: null },
      });
    }
  }
  return result;
}

export function normalizeConversation(data) {
  const base = {
    chief_complaints: [],
    symptoms: [],
    history: [],
    history_of_present_illness: [],
    medical_history: [],
    medications: [],
    allergies: [],
    investigations: [],
    relevant_negatives: [],
    red_flags: [],
    other: {},
  };

  if (!data || typeof data !== "object") {
    return base;
  }

  const known = {
    chief_complaints: "chief_complaints",
    chief_complaint: "chief_complaints",
    symptoms: "symptoms",
    history: "history",
    history_of_present_illness: "history_of_present_illness",
    medical_history: "medical_history",
    medications: "medications",
    medication_history: "medications",
    allergies: "allergies",
    investigations: "investigations",
    relevant_negatives: "relevant_negatives",
    red_flags: "red_flags",
  };

  const consumed = new Set();
  for (const [src, dest] of Object.entries(known)) {
    if (src in data) {
      base[dest] = toItems(data[src], SourceType.CONVERSATION, src);
      consumed.add(src);
    }
  }

  for (const [key, val] of Object.entries(data)) {
    if (!consumed.has(key) && !isEmptyItem(val)) {
      base.other[key] = toItems(val, SourceType.CONVERSATION, key);
    }
  }

  return base;
}

export function normalizeOcr(data) {
  const base = {
    ocr_text: null,
    clinical_entities: [],
    labs: [],
    discharge_findings: [],
    medications: [],
    allergies: [],
    timeline: [],
    other: {},
  };

  if (!data || typeof data !== "object") {
    return base;
  }

  const ocrText = data.ocr_text ?? data.text ?? null;
  if (ocrText !== null && ocrText !== undefined && ocrText !== "") {
    base.ocr_text = String(ocrText);
  }

  const aliases = {
    clinical_entities: "clinical_entities",
    entities: "clinical_entities",
    labs: "labs",
    lab_results: "labs",
    discharge_findings: "discharge_findings",
    discharge_extraction: "discharge_findings",
    medications: "medications",
    drug_information: "medications",
    drugs: "medications",
    allergies: "allergies",
    timeline: "timeline",
    medical_timeline: "timeline",
  };

  const consumed = new Set(["ocr_text", "text"]);
  for (const [src, dest] of Object.entries(aliases)) {
    if (src in data) {
      base[dest] = toItems(data[src], SourceType.OCR, src);
      consumed.add(src);
    }
  }

  for (const [key, val] of Object.entries(data)) {
    if (!consumed.has(key) && !isEmptyItem(val)) {
      base.other[key] = toItems(val, SourceType.OCR, key);
    }
  }

  return base;
}

export function buildSummaryInput({
  conversation = null,
  ocr = null,
  timeline = null,
} = {}) {
  const events = [];
  for (const raw of timeline || []) {
    if (!raw || typeof raw !== "object") continue;
    if ("provenance" in raw && "event" in raw) {
      events.push(raw);
      continue;
    }
    const date = raw.date ?? raw.datetime ?? raw.timestamp ?? null;
    const event = raw.event ?? raw.description ?? raw.text ?? null;
    if (event) {
      events.push({
        date: date !== null && date !== undefined ? String(date) : null,
        event: String(event),
        provenance: {
          source: SourceType.TIMELINE,
          path: "timeline",
          note: null,
        },
      });
    }
  }

  return {
    conversation:
      conversation !== null && conversation !== undefined
        ? normalizeConversation(conversation)
        : null,
    ocr: ocr !== null && ocr !== undefined ? normalizeOcr(ocr) : null,
    timeline: events,
  };
}
