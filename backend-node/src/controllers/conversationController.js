import { extractPatientToken, validatePatientSession } from "../middleware/auth.js";
import { getClientIp, recordAuditLog } from "../repositories/auditLogRepository.js";
import { createRedFlagRepository } from "../repositories/redFlagRepository.js";
import { createSessionRepository } from "../repositories/sessionRepository.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";

export function createConversationController({ prisma, aiGateway }) {
  const sessionRepo = createSessionRepository(prisma);
  const redFlagRepo = createRedFlagRepository(prisma);

  return {
    async startConversation(req, res, next) {
      try {
        const { session_id: sessionId, complaint, language, mode } =
          req.validatedBody;
        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        const bridgeResult = await aiGateway.conversation.startConversation({
          complaint,
          language,
          mode,
        });

        await sessionRepo.update(session.id, {
          dialogueState: bridgeResult.state,
        });

        await recordAuditLog(
          {
            actorType: "patient",
            actorId: String(session.patientId),
            action: "CONVERSATION_STARTED",
            entityType: "session",
            entityId: String(session.id),
            sessionId: session.id,
            metadata: {
              complaint: bridgeResult.complaint,
              mode: bridgeResult.mode,
              language,
            },
            ipAddress: getClientIp(req),
          },
          prisma
        );

        return res.json({
          session_id: session.id,
          complaint: bridgeResult.complaint,
          mode: bridgeResult.mode,
          question: bridgeResult.question,
          completed: Boolean(bridgeResult.completed),
        });
      } catch (err) {
        return next(err);
      }
    },

    async answerConversation(req, res, next) {
      try {
        const {
          session_id: sessionId,
          field_id: fieldId,
          answer,
          question_id: questionId,
          input_type: inputType,
        } = req.validatedBody;

        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        if (!session.dialogueState) {
          throw new NotFoundError(
            "No active conversation found for this session. Start the conversation first."
          );
        }

        if (
          answer === null ||
          answer === undefined ||
          (typeof answer === "string" && !answer.trim())
        ) {
          throw new BadRequestError("Answer cannot be empty.");
        }

        const bridgeResult = await aiGateway.conversation.submitAnswer({
          state: session.dialogueState,
          field_id: fieldId,
          answer,
          question_id: questionId ?? null,
          input_type: inputType,
        });

        await prisma.$transaction(async (tx) => {
          await sessionRepo.update(
            session.id,
            { dialogueState: bridgeResult.state },
            tx
          );

          if (bridgeResult.red_flag?.detected) {
            await redFlagRepo.create(
              {
                sessionId: session.id,
                flagId: bridgeResult.red_flag.flag_id ?? null,
                category: bridgeResult.red_flag.category ?? null,
                priority: bridgeResult.red_flag.priority ?? null,
                matchedPattern: bridgeResult.red_flag.matched_pattern ?? null,
                matchedFields: bridgeResult.red_flag.matched_fields || [],
                matchedText: bridgeResult.red_flag.matched_text ?? null,
                explanation: bridgeResult.red_flag.explanation ?? null,
              },
              tx
            );
          }
        });

        if (bridgeResult.red_flag?.detected) {
          await recordAuditLog(
            {
              actorType: "system",
              actorId: "red-flag-detector",
              action: "RED_FLAG_DETECTED",
              entityType: "session",
              entityId: String(session.id),
              sessionId: session.id,
              metadata: {
                category: bridgeResult.red_flag.category,
                priority: bridgeResult.red_flag.priority,
              },
              ipAddress: getClientIp(req),
            },
            prisma
          );
        }

        return res.json({
          next_question: bridgeResult.next_question ?? null,
          completed: Boolean(bridgeResult.completed),
          red_flag: bridgeResult.red_flag ?? null,
        });
      } catch (err) {
        return next(err);
      }
    },

    async getNextQuestion(req, res, next) {
      try {
        const { sessionId } = req.validatedParams;
        const patientToken = extractPatientToken(req);
        const session = await validatePatientSession(sessionId, patientToken, prisma);

        if (!session.dialogueState) {
          throw new NotFoundError(
            "No active conversation found for this session."
          );
        }

        const bridgeResult = await aiGateway.conversation.getNextQuestion({
          state: session.dialogueState,
        });

        if (bridgeResult.state) {
          await sessionRepo.update(session.id, {
            dialogueState: bridgeResult.state,
          });
        }

        return res.json({
          question: bridgeResult.question ?? null,
          completed: Boolean(bridgeResult.completed),
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
