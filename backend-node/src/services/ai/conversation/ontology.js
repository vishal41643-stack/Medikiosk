export const ComplaintType = Object.freeze({
  FEVER: "fever",
  CHEST_PAIN: "chest_pain",
  COUGH: "cough",
  HEADACHE: "headache",
  ABDOMINAL_PAIN: "abdominal_pain",
});

export const ClinicalDataType = Object.freeze({
  TEXT: "text",
  YES_NO: "yes_no",
  NUMERIC: "numeric",
  DURATION: "duration",
  DATETIME: "datetime",
  SINGLE_CHOICE: "single_choice",
  MULTIPLE_CHOICE: "multiple_choice",
});

function field(
  identifier,
  name,
  description,
  dataType,
  complaint,
  { core = false, triageRelevant = false, priority }
) {
  return Object.freeze({
    identifier,
    name,
    description,
    data_type: dataType,
    core,
    triage_relevant: triageRelevant,
    complaints: Object.freeze([complaint]),
    priority,
  });
}

export const GENERAL_HISTORY_FIELDS = Object.freeze([
  Object.freeze({
    identifier: "past_medical_history",
    name: "Past Medical History",
    description: "Previous medical conditions, diagnoses, or significant illnesses.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 1,
  }),
  Object.freeze({
    identifier: "past_surgical_history",
    name: "Past Surgical History",
    description: "Previous surgeries, procedures, or significant hospitalisations.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 2,
  }),
  Object.freeze({
    identifier: "current_medications",
    name: "Medication History",
    description: "Current medicines, regular treatments, or supplements being taken.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 3,
  }),
  Object.freeze({
    identifier: "allergies",
    name: "Allergies / Hypersensitivities",
    description: "Known medicine, food, or other allergies or hypersensitivities.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 4,
  }),
  Object.freeze({
    identifier: "family_history",
    name: "Family History",
    description: "Important illnesses or health conditions in close family members.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 5,
  }),
  Object.freeze({
    identifier: "personal_history",
    name: "Personal History",
    description:
      "Relevant lifestyle, occupation, tobacco, alcohol, diet, sleep, or other personal factors.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 6,
  }),
  Object.freeze({
    identifier: "review_of_systems",
    name: "Review of Systems",
    description: "Other symptoms not already covered in the current complaint history.",
    data_type: ClinicalDataType.TEXT,
    core: false,
    triage_relevant: false,
    complaints: Object.freeze([]),
    priority: 7,
  }),
]);

export const GENERAL_HISTORY_FIELD_IDS = Object.freeze(
  GENERAL_HISTORY_FIELDS.map((f) => f.identifier)
);

const ONTOLOGIES = Object.freeze({
  [ComplaintType.FEVER]: Object.freeze({
    complaint: ComplaintType.FEVER,
    description: "Structured history fields relevant to fever.",
    fields: Object.freeze([
      field("onset", "Onset", "When the symptom started.", ClinicalDataType.DATETIME, ComplaintType.FEVER, { core: true, priority: 1 }),
      field("duration", "Duration", "How long the fever has been present.", ClinicalDataType.DURATION, ComplaintType.FEVER, { core: true, priority: 2 }),
      field("severity", "Severity", "Reported severity of the fever.", ClinicalDataType.NUMERIC, ComplaintType.FEVER, { core: true, priority: 3 }),
      field("temperature", "Temperature", "Measured or reported body temperature.", ClinicalDataType.NUMERIC, ComplaintType.FEVER, { core: true, priority: 4 }),
      field("chills", "Chills", "Presence of chills.", ClinicalDataType.YES_NO, ComplaintType.FEVER, { priority: 5 }),
      field("sweating", "Sweating", "Presence or pattern of sweating.", ClinicalDataType.YES_NO, ComplaintType.FEVER, { priority: 6 }),
      field("headache", "Headache", "Presence of headache with the fever.", ClinicalDataType.YES_NO, ComplaintType.FEVER, { priority: 7 }),
      field("cough", "Cough", "Presence of cough with the fever.", ClinicalDataType.YES_NO, ComplaintType.FEVER, { priority: 8 }),
      field("associated_symptoms", "Associated Symptoms", "Other symptoms occurring with the fever.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.FEVER, { priority: 9 }),
    ]),
  }),

  [ComplaintType.CHEST_PAIN]: Object.freeze({
    complaint: ComplaintType.CHEST_PAIN,
    description: "Structured history fields relevant to chest pain.",
    fields: Object.freeze([
      field("onset", "Onset", "When the chest pain started.", ClinicalDataType.DATETIME, ComplaintType.CHEST_PAIN, { core: true, priority: 1 }),
      field("location", "Location", "Location of the chest pain.", ClinicalDataType.TEXT, ComplaintType.CHEST_PAIN, { core: true, priority: 2 }),
      field("character", "Character", "Description of the character of the pain.", ClinicalDataType.TEXT, ComplaintType.CHEST_PAIN, { core: true, priority: 3 }),
      field("duration", "Duration", "How long the pain lasts or has been present.", ClinicalDataType.DURATION, ComplaintType.CHEST_PAIN, { core: true, priority: 4 }),
      field("radiation", "Radiation", "Whether the pain spreads to another area.", ClinicalDataType.TEXT, ComplaintType.CHEST_PAIN, { priority: 5 }),
      field("aggravating_factors", "Aggravating Factors", "Factors that make the pain worse.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.CHEST_PAIN, { priority: 6 }),
      field("relieving_factors", "Relieving Factors", "Factors that reduce the pain.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.CHEST_PAIN, { priority: 7 }),
      field("severity", "Severity", "Reported severity of the pain.", ClinicalDataType.NUMERIC, ComplaintType.CHEST_PAIN, { core: true, priority: 8 }),
      field("associated_symptoms", "Associated Symptoms", "Other symptoms occurring with the chest pain.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.CHEST_PAIN, { triageRelevant: true, priority: 9 }),
    ]),
  }),

  [ComplaintType.COUGH]: Object.freeze({
    complaint: ComplaintType.COUGH,
    description: "Structured history fields relevant to cough.",
    fields: Object.freeze([
      field("onset", "Onset", "When the cough started.", ClinicalDataType.DATETIME, ComplaintType.COUGH, { core: true, priority: 1 }),
      field("duration", "Duration", "How long the cough has been present.", ClinicalDataType.DURATION, ComplaintType.COUGH, { core: true, priority: 2 }),
      field("severity", "Severity", "Reported severity of the cough.", ClinicalDataType.NUMERIC, ComplaintType.COUGH, { core: true, priority: 3 }),
      field("nature", "Dry or Productive", "Whether the cough is dry or produces sputum.", ClinicalDataType.SINGLE_CHOICE, ComplaintType.COUGH, { core: true, priority: 4 }),
      field("sputum", "Sputum", "Presence of sputum with the cough.", ClinicalDataType.YES_NO, ComplaintType.COUGH, { priority: 5 }),
      field("sputum_characteristics", "Sputum Characteristics", "Relevant characteristics of the sputum.", ClinicalDataType.TEXT, ComplaintType.COUGH, { priority: 6 }),
      field("blood_presence", "Blood Presence", "Whether blood is reported with the cough.", ClinicalDataType.YES_NO, ComplaintType.COUGH, { triageRelevant: true, priority: 7 }),
      field("fever", "Fever", "Whether fever is present with the cough.", ClinicalDataType.YES_NO, ComplaintType.COUGH, { priority: 8 }),
      field("nocturnal_sweating", "Nocturnal Sweating", "Whether there is unusual sweating during the night.", ClinicalDataType.YES_NO, ComplaintType.COUGH, { priority: 9 }),
      field("dyspnea_grade", "Breathing Difficulty", "Reported grade of breathing difficulty associated with the cough.", ClinicalDataType.SINGLE_CHOICE, ComplaintType.COUGH, { priority: 10 }),
      field("associated_symptoms", "Associated Symptoms", "Other symptoms occurring with the cough.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.COUGH, { priority: 11 }),
      field("aggravating_factors", "Aggravating Factors", "Factors that make the cough worse.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.COUGH, { priority: 12 }),
    ]),
  }),

  [ComplaintType.HEADACHE]: Object.freeze({
    complaint: ComplaintType.HEADACHE,
    description: "Structured history fields relevant to headache.",
    fields: Object.freeze([
      field("onset", "Onset", "When the headache started.", ClinicalDataType.DATETIME, ComplaintType.HEADACHE, { core: true, priority: 1 }),
      field("duration", "Duration", "How long the headache lasts or has been present.", ClinicalDataType.DURATION, ComplaintType.HEADACHE, { core: true, priority: 2 }),
      field("location", "Location", "Location of the headache.", ClinicalDataType.TEXT, ComplaintType.HEADACHE, { core: true, priority: 3 }),
      field("character", "Character", "Description of the character of the headache.", ClinicalDataType.TEXT, ComplaintType.HEADACHE, { core: true, priority: 4 }),
      field("severity", "Severity", "Reported severity of the headache.", ClinicalDataType.NUMERIC, ComplaintType.HEADACHE, { core: true, priority: 5 }),
      field("frequency_pattern", "Frequency and Pattern", "Frequency and temporal pattern of headaches.", ClinicalDataType.TEXT, ComplaintType.HEADACHE, { priority: 6 }),
      field("aggravating_factors", "Aggravating Factors", "Factors that make the headache worse.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.HEADACHE, { priority: 7 }),
      field("relieving_factors", "Relieving Factors", "Factors that reduce the headache.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.HEADACHE, { priority: 8 }),
      field("associated_symptoms", "Associated Symptoms", "Other symptoms occurring with the headache.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.HEADACHE, { triageRelevant: true, priority: 9 }),
    ]),
  }),

  [ComplaintType.ABDOMINAL_PAIN]: Object.freeze({
    complaint: ComplaintType.ABDOMINAL_PAIN,
    description: "Structured history fields relevant to abdominal pain.",
    fields: Object.freeze([
      field("onset", "Onset", "When the abdominal pain started.", ClinicalDataType.DATETIME, ComplaintType.ABDOMINAL_PAIN, { core: true, priority: 1 }),
      field("location", "Location", "Location of the abdominal pain.", ClinicalDataType.TEXT, ComplaintType.ABDOMINAL_PAIN, { core: true, priority: 2 }),
      field("character", "Character", "Description of the character of the pain.", ClinicalDataType.TEXT, ComplaintType.ABDOMINAL_PAIN, { core: true, priority: 3 }),
      field("duration", "Duration", "How long the pain lasts or has been present.", ClinicalDataType.DURATION, ComplaintType.ABDOMINAL_PAIN, { core: true, priority: 4 }),
      field("severity", "Severity", "Reported severity of the pain.", ClinicalDataType.NUMERIC, ComplaintType.ABDOMINAL_PAIN, { core: true, priority: 5 }),
      field("radiation", "Radiation", "Whether the pain spreads to another area.", ClinicalDataType.TEXT, ComplaintType.ABDOMINAL_PAIN, { priority: 6 }),
      field("aggravating_factors", "Aggravating Factors", "Factors that make the pain worse.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.ABDOMINAL_PAIN, { priority: 7 }),
      field("relieving_factors", "Relieving Factors", "Factors that reduce the pain.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.ABDOMINAL_PAIN, { priority: 8 }),
      field("associated_symptoms", "Associated Symptoms", "Other symptoms occurring with the abdominal pain.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.ABDOMINAL_PAIN, { priority: 9 }),
      field("bowel_related_symptoms", "Bowel-related Symptoms", "Relevant changes or symptoms related to bowel habits.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.ABDOMINAL_PAIN, { priority: 10 }),
      field("vomiting_nausea", "Vomiting or Nausea", "Presence of nausea or vomiting.", ClinicalDataType.MULTIPLE_CHOICE, ComplaintType.ABDOMINAL_PAIN, { priority: 11 }),
    ]),
  }),
});

export const OntologyRegistry = {
  get(complaint) {
    const key = String(complaint || "").trim().toLowerCase().replace(/ /g, "_");
    const ontology = ONTOLOGIES[key];
    if (!ontology) {
      throw new Error(`Unknown clinical complaint: ${JSON.stringify(complaint)}`);
    }
    return ontology;
  },

  getGeneralHistoryFields() {
    return GENERAL_HISTORY_FIELDS;
  },

  all() {
    return Object.values(ONTOLOGIES);
  },
};

export const COMPLAINT_FIELDS = Object.freeze(
  Object.fromEntries(
    OntologyRegistry.all().map((o) => [
      o.complaint,
      Object.freeze([
        ...o.fields.map((f) => f.identifier),
        ...GENERAL_HISTORY_FIELD_IDS,
      ]),
    ])
  )
);

export const SUPPORTED_COMPLAINTS = Object.freeze(Object.keys(COMPLAINT_FIELDS));
