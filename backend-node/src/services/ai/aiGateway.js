import { createConversationAiService } from "./conversation/conversationAiService.js";
import { createOcrService } from "./ocr/ocrService.js";
import { createSarvamService } from "./sarvam/sarvamService.js";
import { createSemanticService } from "./semantic/semanticService.js";
import { createSummaryAiService } from "./summary/summaryAiService.js";
import { createTtsService } from "./tts/ttsService.js";

export function createAiGateway(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;

  const sarvam = createSarvamService({
    fetchImpl,
    ...options.sarvam,
  });
  const tts = createTtsService({
    ...options.tts,
  });
  const ocr = createOcrService({
    fetchImpl,
    ...options.ocr,
  });
  const semantic = createSemanticService({
    fetchImpl,
    ...options.semantic,
  });
  const conversation = createConversationAiService({
    semanticService: semantic,
    ...options.conversation,
  });
  const summary = createSummaryAiService({
    semanticService: semantic,
    ...options.summary,
  });

  return {
    sarvam,
    tts,
    ocr,
    semantic,
    conversation,
    summary,

    checkAllHealth() {
      return this.health();
    },

    async health() {
      const [ocrHealth, semanticHealth] = await Promise.all([
        ocr.health(),
        semantic.health(),
      ]);

      return {
        in_process_ai: {
          status: "ok",
          modules: ["asr", "tts", "conversation", "summary", "timeline"],
        },
        ocr_service: ocrHealth,
        semantic_service: semanticHealth,
      };
    },
  };
}
