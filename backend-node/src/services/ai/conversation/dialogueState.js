import { BadRequestError } from "../../../utils/errors.js";
import { COMPLAINT_FIELDS } from "./ontology.js";

export function normalizeComplaint(complaint) {
  if (typeof complaint !== "string") {
    throw new BadRequestError("Complaint must be a string.");
  }
  const value = complaint.trim().toLowerCase().replace(/ /g, "_");
  if (!value) {
    throw new BadRequestError("Complaint cannot be empty.");
  }
  return value;
}

export function normalizeField(fieldId) {
  if (typeof fieldId !== "string") {
    throw new BadRequestError("Field identifier must be a string.");
  }
  const value = fieldId.trim().toLowerCase();
  if (!value) {
    throw new BadRequestError("Field identifier cannot be empty.");
  }
  return value;
}

export function validateComplaint(complaint) {
  if (!(complaint in COMPLAINT_FIELDS)) {
    throw new BadRequestError(`Unknown complaint: ${JSON.stringify(complaint)}`);
  }
}

export function validateValue(value) {
  if (value === null || value === undefined) {
    throw new BadRequestError("Clinical field value cannot be None.");
  }
  if (typeof value === "string" && !value.trim()) {
    throw new BadRequestError("Clinical field value cannot be empty.");
  }
}

export class DialogueState {
  constructor({
    complaint,
    clinical_fields = {},
    answers = [],
    turns = [],
    current_question_id = null,
    previous_question_id = null,
    allowed_fields = null,
  }) {
    this.complaint = complaint;
    this.clinical_fields = { ...(clinical_fields || {}) };
    this.answers = [...(answers || [])];
    this.turns = [...(turns || [])];
    this.current_question_id = current_question_id ?? null;
    this.previous_question_id = previous_question_id ?? null;
    this.allowed_fields = Array.isArray(allowed_fields)
      ? [...allowed_fields]
      : null;
  }

  static create(complaint, { allowedFields = null } = {}) {
    const complaintKey = normalizeComplaint(complaint);
    validateComplaint(complaintKey);

    let normalizedAllowed = null;
    if (allowedFields !== null && allowedFields !== undefined) {
      if (!Array.isArray(allowedFields)) {
        throw new BadRequestError(
          "allowed_fields must be a list of field identifiers."
        );
      }
      normalizedAllowed = [];
      for (const f of allowedFields) {
        const key = normalizeField(f);
        if (!normalizedAllowed.includes(key)) {
          normalizedAllowed.push(key);
        }
      }
    }

    return new DialogueState({
      complaint: complaintKey,
      allowed_fields: normalizedAllowed,
    });
  }

  get relevantFields() {
    if (this.allowed_fields !== null) {
      return this.allowed_fields;
    }
    return COMPLAINT_FIELDS[this.complaint];
  }

  collectedFields() {
    return this.relevantFields.filter((f) => f in this.clinical_fields);
  }

  missingFields() {
    return this.relevantFields.filter((f) => !(f in this.clinical_fields));
  }

  isFieldMissing(fieldId) {
    const key = normalizeField(fieldId);
    this.validateFieldForState(key);
    return !(key in this.clinical_fields);
  }

  getFieldValue(fieldId) {
    const key = normalizeField(fieldId);
    this.validateFieldForState(key);
    if (!(key in this.clinical_fields)) {
      throw new BadRequestError(`Field ${JSON.stringify(key)} has not been collected.`);
    }
    return this.clinical_fields[key].value;
  }

  validateFieldForState(fieldId) {
    validateComplaint(this.complaint);
    if (!this.relevantFields.includes(fieldId)) {
      throw new BadRequestError(
        `Unknown field ${JSON.stringify(fieldId)} for complaint ${JSON.stringify(this.complaint)}`
      );
    }
  }

  updateField(fieldId, value, { source = null } = {}) {
    const fieldKey = normalizeField(fieldId);
    this.validateFieldForState(fieldKey);
    validateValue(value);

    const fieldValue = {
      field_id: fieldKey,
      value,
      source: source ?? null,
      updated_at: new Date().toISOString(),
    };
    this.clinical_fields[fieldKey] = fieldValue;
    return fieldValue;
  }

  recordAnswer({ field_id, value, question_id = null, source = null }) {
    const fieldKey = normalizeField(field_id);
    this.validateFieldForState(fieldKey);
    validateValue(value);

    this.answers.push({
      field_id: fieldKey,
      value,
      question_id: question_id ?? null,
      source: source ?? null,
    });

    return this.updateField(fieldKey, value, { source });
  }

  recordTurn(turn) {
    if (!turn || typeof turn !== "object") {
      throw new BadRequestError("turn must be an object.");
    }
    this.turns.push({
      turn_id: turn.turn_id,
      role: turn.role,
      text: turn.text ?? null,
      question_id: turn.question_id ?? null,
      field_id: turn.field_id ?? null,
      timestamp: turn.timestamp ?? new Date().toISOString(),
    });

    if (turn.question_id) {
      this.previous_question_id = this.current_question_id;
      this.current_question_id = turn.question_id;
    }
  }

  setCurrentQuestion(questionId) {
    let normalized = questionId;
    if (questionId !== null && questionId !== undefined) {
      if (typeof questionId !== "string") {
        throw new BadRequestError("question_id must be a string or null.");
      }
      normalized = questionId.trim();
      if (!normalized) {
        throw new BadRequestError("question_id cannot be empty.");
      }
    } else {
      normalized = null;
    }

    this.previous_question_id = this.current_question_id;
    this.current_question_id = normalized;
  }
}
