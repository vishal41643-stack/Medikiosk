import { BadRequestError } from "../../../utils/errors.js";
import { AyushMode } from "./ayushMode.js";
import {
  DialogueManager,
  serializeConversationResult,
  serializeQuestion,
} from "./dialogueManager.js";
import { normaliseLanguage, resolveComplaint } from "./questionBank.js";

export function createConversationAiService({ semanticService = null } = {}) {
  return {
    async startConversation({ complaint, language = "en", mode = "allopathy" }) {
      const normalizedMode = String(mode || "").trim().toLowerCase();
      if (!["allopathy", "ayush"].includes(normalizedMode)) {
        throw new BadRequestError(
          "Unsupported conversation mode. Use 'allopathy' or 'ayush'."
        );
      }

      const resolvedComplaint = resolveComplaint(complaint);
      if (!resolvedComplaint) {
        throw new BadRequestError(
          "Chief complaint could not be mapped to a supported complaint. " +
            "Supported complaints are: fever, chest pain, cough, headache, " +
            "and abdominal pain."
        );
      }

      let resolvedLang;
      try {
        resolvedLang = normaliseLanguage(language);
      } catch {
        throw new BadRequestError(
          `Unsupported conversation language: ${language}`
        );
      }

      const ayushMode = normalizedMode === "ayush" ? new AyushMode() : null;
      const manager = DialogueManager.create(resolvedComplaint, {
        language: resolvedLang,
        ayushMode,
        semanticService,
      });
      const question = manager.start();

      return {
        complaint: resolvedComplaint,
        mode: normalizedMode,
        question: serializeQuestion(question, manager.language),
        completed: question === null,
        state: manager.serialize(),
      };
    },

    async submitAnswer({
      state,
      field_id,
      answer,
      question_id = null,
      input_type = "touch",
    }) {
      if (
        answer === null ||
        answer === undefined ||
        (typeof answer === "string" && !answer.trim())
      ) {
        throw new BadRequestError("Answer cannot be empty.");
      }

      const normalizedInputType = String(input_type || "").trim().toLowerCase();
      if (!["voice", "touch"].includes(normalizedInputType)) {
        throw new BadRequestError(
          "Invalid input_type. Use 'voice' or 'touch'."
        );
      }

      let manager;
      try {
        manager = DialogueManager.restore(state, { semanticService });
      } catch (err) {
        throw new BadRequestError(
          `Invalid conversation state snapshot: ${err?.message || "invalid state"}`
        );
      }

      const result =
        normalizedInputType === "voice"
          ? await manager.processVoiceAnswer(field_id, String(answer), {
              questionId: question_id,
            })
          : await manager.processTextAnswer(field_id, String(answer), {
              questionId: question_id,
            });

      const serialized = serializeConversationResult(result, manager.language);
      serialized.state = manager.serialize();
      return serialized;
    },

    async getNextQuestion({ state }) {
      let manager;
      try {
        manager = DialogueManager.restore(state, { semanticService });
      } catch (err) {
        throw new BadRequestError(
          `Invalid conversation state snapshot: ${err?.message || "invalid state"}`
        );
      }

      const question = manager.getNextQuestion();
      return {
        question: serializeQuestion(question, manager.language),
        completed: question === null,
        state: manager.serialize(),
      };
    },
  };
}
