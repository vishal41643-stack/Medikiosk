import { BadRequestError } from "../../../utils/errors.js";
import {
  AdaptiveQuestioning,
  answerEstablishesPersistentDuration,
} from "./adaptiveQuestioning.js";
import { AyushMode } from "./ayushMode.js";
import { DialogueState } from "./dialogueState.js";
import { OntologyRegistry } from "./ontology.js";
import {
  getQuestionsForField,
  normaliseLanguage,
  QuestionLanguage,
} from "./questionBank.js";
import { RedFlagDetector } from "./redFlags.js";

function createStandardQuestionBankAdapter() {
  return {
    getQuestionsForField(complaint, field, { language = null } = {}) {
      const fieldId = typeof field === "string" ? field : field?.identifier ?? field;
      return getQuestionsForField(complaint, String(fieldId), { language });
    },
  };
}

function createAyushQuestionBankAdapter(ayushMode) {
  return {
    getQuestionsForField(_complaint, field) {
      const fieldId =
        typeof field === "string"
          ? field
          : field?.identifier ?? field?.field_id ?? String(field);
      return ayushMode.questions().filter((q) => q.field_id === String(fieldId));
    },
  };
}

export function serializeQuestion(question, language = "en") {
  if (!question) return null;

  // Standard Allopathy Question
  if ("question_id" in question) {
    return {
      id: question.question_id,
      field_id: question.field_id,
      question: question.text,
      language: question.language,
      answer_type: question.answer_type,
      options: [...(question.options || [])],
      priority: question.priority,
    };
  }

  // AYUSH Question
  return {
    id: question.id,
    field_id: question.field_id,
    question:
      typeof question.textFor === "function"
        ? question.textFor(language)
        : question.text,
    language,
    answer_type: "text",
    options: [],
    priority: null,
  };
}

export function serializeConversationResult(result, language = "en") {
  const rf = result.red_flag;
  return {
    next_question: serializeQuestion(result.next_question, language),
    completed: Boolean(result.completed),
    red_flag: rf
      ? {
          detected: Boolean(rf.detected),
          category: rf.category ?? null,
          matched_pattern: rf.matched_pattern ?? null,
          flag_id: rf.flag_id ?? null,
          priority: rf.priority ?? null,
          matched_fields: [...(rf.matched_fields || [])],
          matched_text: rf.matched_text ?? null,
          explanation: rf.explanation ?? null,
        }
      : null,
  };
}

export class DialogueManager {
  constructor(
    state,
    {
      language = QuestionLanguage.ENGLISH,
      redFlagDetector = null,
      ayushMode = null,
      semanticService = null,
    } = {}
  ) {
    this.state = state;
    this.ayushMode = ayushMode;

    if (this.ayushMode !== null) {
      this.state.allowed_fields = [...this.ayushMode.fields];
    }

    this.language = normaliseLanguage(language);
    this.redFlagDetector =
      redFlagDetector ?? new RedFlagDetector({ semanticService });

    const questionBank =
      this.ayushMode !== null
        ? createAyushQuestionBankAdapter(this.ayushMode)
        : createStandardQuestionBankAdapter();
    const fieldProvider = this.ayushMode !== null ? this.ayushMode : null;

    this._questioning = new AdaptiveQuestioning({
      ontology: OntologyRegistry,
      questionBank,
      dialogueState: this.state,
      fieldProvider,
    });
  }

  static create(
    complaint,
    {
      language = QuestionLanguage.ENGLISH,
      redFlagDetector = null,
      ayushMode = null,
      semanticService = null,
    } = {}
  ) {
    const state = DialogueState.create(complaint);
    return new DialogueManager(state, {
      language,
      redFlagDetector,
      ayushMode,
      semanticService,
    });
  }

  start() {
    return this.getNextQuestion();
  }

  getNextQuestion() {
    const result = this._questioning.getNextQuestion({
      language: this.language,
    });

    if (!result.question) {
      return null;
    }

    const question = result.question;
    if ("question_id" in question) {
      if (question.language === this.language) {
        this.state.setCurrentQuestion(question.question_id);
        return question;
      }

      const localized = getQuestionsForField(
        this.state.complaint,
        question.field_id,
        { language: this.language }
      );
      if (!localized.length) return null;
      this.state.setCurrentQuestion(localized[0].question_id);
      return localized[0];
    }

    if (question.id) {
      this.state.setCurrentQuestion(String(question.id));
    }
    return question;
  }

  async recordAnswer(
    fieldId,
    value,
    { questionId = null, source = null, textForRedFlags = null } = {}
  ) {
    const resolvedQuestionId =
      questionId !== null && questionId !== undefined
        ? questionId
        : this.state.current_question_id;

    this.state.recordAnswer({
      field_id: fieldId,
      value,
      question_id: resolvedQuestionId,
      source,
    });

    this._captureExplicitDurationFromOnset(fieldId, value);

    if (this.ayushMode !== null) {
      this.ayushMode.updateField(fieldId, value);
    }

    const redFlagText =
      textForRedFlags !== null && textForRedFlags !== undefined
        ? textForRedFlags
        : typeof value === "string"
          ? value
          : null;

    let redFlag = null;
    if (redFlagText) {
      const detected = await this.redFlagDetector.detect(redFlagText);
      if (detected.detected) {
        redFlag = detected;
      }
    }

    this._recordPatientTurn({
      fieldId,
      value,
      questionId: resolvedQuestionId,
    });

    const nextQuestion = this.getNextQuestion();

    return {
      next_question: nextQuestion,
      red_flag: redFlag,
      completed: nextQuestion === null,
    };
  }

  async processVoiceAnswer(fieldId, transcript, { questionId = null } = {}) {
    if (typeof transcript !== "string") {
      throw new BadRequestError("transcript must be a string.");
    }
    const clean = transcript.trim();
    if (!clean) {
      throw new BadRequestError("transcript cannot be empty.");
    }
    return this.recordAnswer(fieldId, clean, {
      questionId,
      source: "voice",
      textForRedFlags: clean,
    });
  }

  async processTextAnswer(fieldId, text, { questionId = null } = {}) {
    if (typeof text !== "string") {
      throw new BadRequestError("text must be a string.");
    }
    const clean = text.trim();
    if (!clean) {
      throw new BadRequestError("text cannot be empty.");
    }
    return this.recordAnswer(fieldId, clean, {
      questionId,
      source: "text",
      textForRedFlags: clean,
    });
  }

  _captureExplicitDurationFromOnset(fieldId, value) {
    const fieldKey = typeof fieldId === "string" ? fieldId.trim().toLowerCase() : "";
    const complaint = String(this.state.complaint || "").trim().toLowerCase();

    if (
      fieldKey !== "onset" ||
      !["fever", "cough", "abdominal_pain"].includes(complaint)
    ) {
      return;
    }

    if (!answerEstablishesPersistentDuration(value)) {
      return;
    }

    if (this.state.isFieldMissing("duration")) {
      this.state.updateField("duration", value, {
        source: "derived_from_explicit_onset_duration",
      });
    }
  }

  _recordPatientTurn({ fieldId, value, questionId }) {
    const text = typeof value === "string" ? value : String(value);
    const turnNumber = this.state.turns.length + 1;
    this.state.recordTurn({
      turn_id: `patient-${turnNumber}`,
      role: "patient",
      text,
      question_id: questionId ?? null,
      field_id: fieldId,
    });
  }

  serialize() {
    return {
      complaint: this.state.complaint,
      language: this.language,
      mode: this.ayushMode !== null ? "ayush" : "allopathy",
      clinical_fields: { ...this.state.clinical_fields },
      answers: [...this.state.answers],
      turns: [...this.state.turns],
      current_question_id: this.state.current_question_id,
      previous_question_id: this.state.previous_question_id,
      allowed_fields:
        this.state.allowed_fields !== null
          ? [...this.state.allowed_fields]
          : null,
      ayush_include_general_history:
        this.ayushMode !== null ? this.ayushMode.includeGeneralHistory : true,
      ayush_values: this.ayushMode !== null ? { ...this.ayushMode._values } : {},
    };
  }

  static restore(payload, { semanticService = null } = {}) {
    if (!payload || typeof payload !== "object" || !payload.complaint) {
      throw new Error("Missing complaint in conversation state snapshot");
    }

    const mode = String(payload.mode || "allopathy").trim().toLowerCase();
    const language = normaliseLanguage(payload.language || "en");

    const state = new DialogueState({
      complaint: String(payload.complaint),
      clinical_fields: payload.clinical_fields || {},
      answers: payload.answers || [],
      turns: payload.turns || [],
      current_question_id: payload.current_question_id ?? null,
      previous_question_id: payload.previous_question_id ?? null,
      allowed_fields: Array.isArray(payload.allowed_fields)
        ? payload.allowed_fields
        : null,
    });

    const ayushMode =
      mode === "ayush"
        ? new AyushMode({
            includeGeneralHistory:
              payload.ayush_include_general_history ?? true,
            values: payload.ayush_values || {},
          })
        : null;

    return new DialogueManager(state, {
      language,
      ayushMode,
      semanticService,
    });
  }
}
