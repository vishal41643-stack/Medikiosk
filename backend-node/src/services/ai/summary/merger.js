import { VerificationStatus } from "./schemas.js";

const NON_CLINICAL_DOCUMENT_FIELDS = new Set([
  "document_id",
  "documentid",
  "filename",
  "file_name",
  "document_type",
  "documenttype",
  "patient",
  "patient_id",
  "patientid",
  "hospital_id",
  "hospitalid",
  "id",
  "raw_text",
  "ocr_text",
  "text",
  "confidence",
  "processing_status",
]);

function canonicalKey(value) {
  if (value === null || value === undefined) {
    return String(value).toLowerCase();
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalKey(item)).join(",")}]`;
  }
  if (typeof value === "object") {
    const entries = Object.keys(value)
      .sort()
      .map((k) => `${k}:${canonicalKey(value[k])}`);
    return `{${entries.join(",")}}`;
  }
  return String(value).trim().toLowerCase();
}

function mergeLists(...groups) {
  const result = [];
  const provenance = [];
  const seen = new Set();

  for (const group of groups) {
    for (const item of group || []) {
      const k = canonicalKey(item.value);
      if (!seen.has(k)) {
        seen.add(k);
        result.push(item.value);
        provenance.push(item.provenance);
      }
    }
  }

  return [result, provenance];
}

function mergeField(field, groups, conflicts, provenance, detectConflict = true) {
  const [values, prov] = mergeLists(...groups);
  provenance[field] = prov;

  if (detectConflict && values.length > 1) {
    conflicts[field] = {
      values,
      provenances: prov,
    };
  }

  return values;
}

function clinicalDocumentEntities(entities = []) {
  const result = [];

  for (const item of entities) {
    const path = String(item?.provenance?.path || "")
      .trim()
      .toLowerCase()
      .replace(/-/g, "_")
      .replace(/ /g, "_");

    if (NON_CLINICAL_DOCUMENT_FIELDS.has(path)) {
      continue;
    }

    const parts = path.split(".");
    const finalComponent = parts[parts.length - 1] || "";
    if (NON_CLINICAL_DOCUMENT_FIELDS.has(finalComponent)) {
      continue;
    }

    if (item?.value && typeof item.value === "object" && !Array.isArray(item.value)) {
      const innerField = String(item.value.field || item.value.type || "")
        .trim()
        .toLowerCase()
        .replace(/-/g, "_")
        .replace(/ /g, "_");
      if (NON_CLINICAL_DOCUMENT_FIELDS.has(innerField)) {
        continue;
      }
    }

    result.push(item);
  }

  return result;
}

export function mergeSources(data) {
  const c = data?.conversation ?? null;
  const o = data?.ocr ?? null;

  const sections = {
    chief_complaints: [],
    history_of_present_illness: [],
    relevant_symptoms: [],
    medical_history: [],
    medication_history: [],
    allergies: [],
    investigations: [],
    document_derived_findings: [],
    timeline: [],
    red_flags: [],
    relevant_negatives: [],
    other: {},
  };

  const conflicts = {};
  const provenance = {};

  const ocrClinicalEntities = o
    ? clinicalDocumentEntities(o.clinical_entities)
    : [];

  sections.chief_complaints = mergeField(
    "chief_complaints",
    [c ? c.chief_complaints : []],
    conflicts,
    provenance
  );

  sections.history_of_present_illness = mergeField(
    "history_of_present_illness",
    [c ? c.history_of_present_illness : []],
    conflicts,
    provenance,
    false
  );

  sections.relevant_symptoms = mergeField(
    "relevant_symptoms",
    [c ? c.symptoms : []],
    conflicts,
    provenance
  );

  sections.medical_history = mergeField(
    "medical_history",
    [c ? c.medical_history : []],
    conflicts,
    provenance
  );

  sections.medication_history = mergeField(
    "medication_history",
    [c ? c.medications : [], o ? o.medications : []],
    conflicts,
    provenance
  );

  sections.allergies = mergeField(
    "allergies",
    [c ? c.allergies : [], o ? o.allergies : []],
    conflicts,
    provenance
  );

  sections.investigations = mergeField(
    "investigations",
    [c ? c.investigations : [], o ? o.labs : []],
    conflicts,
    provenance
  );

  sections.document_derived_findings = mergeField(
    "document_derived_findings",
    [o ? o.discharge_findings : [], ocrClinicalEntities],
    conflicts,
    provenance
  );

  sections.red_flags = mergeField(
    "red_flags",
    [c ? c.red_flags : []],
    conflicts,
    provenance
  );

  sections.relevant_negatives = mergeField(
    "relevant_negatives",
    [c ? c.relevant_negatives : []],
    conflicts,
    provenance
  );

  const timeline = [...(data?.timeline || [])];
  if (o) {
    for (const item of o.timeline || []) {
      timeline.push({
        event: item.value,
        provenance: item.provenance,
      });
    }
  }
  sections.timeline = timeline;

  provenance.timeline = [
    ...(data?.timeline || []).map((e) => e.provenance),
    ...(o ? (o.timeline || []).map((item) => item.provenance) : []),
  ];

  const other = {};
  const otherGroups = [];
  if (c?.other) otherGroups.push(c.other);
  if (o?.other) otherGroups.push(o.other);

  const keys = Array.from(
    new Set(otherGroups.flatMap((g) => Object.keys(g)))
  ).sort();

  for (const key of keys) {
    const groups = otherGroups.map((g) => g[key] || []);
    const [values, prov] = mergeLists(...groups);
    if (values.length > 0) {
      other[key] = values;
      provenance[`other.${key}`] = prov;
    }
  }

  sections.other = other;

  return {
    sections,
    conflicts,
    provenance,
    verification_status:
      Object.keys(conflicts).length > 0
        ? VerificationStatus.NEEDS_REVIEW
        : VerificationStatus.UNVERIFIED,
  };
}
