import { extractPatientToken, validatePatientSession } from "../middleware/auth.js";
import { validateAudioUpload } from "../services/ai/sarvam/sarvamService.js";

export function createAsrController({ prisma, aiGateway }) {
  return {
    async transcribePreSession(req, res, next) {
      try {
        validateAudioUpload(req.file);
        const result = await aiGateway.sarvam.transcribeAudio({
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        });
        return res.json(result);
      } catch (err) {
        return next(err);
      }
    },

    async transcribeForSession(req, res, next) {
      try {
        const { session_id: sessionId } = req.validatedQuery;
        if (sessionId !== undefined) {
          const patientToken = extractPatientToken(req);
          await validatePatientSession(sessionId, patientToken, prisma);
        }

        validateAudioUpload(req.file);
        const result = await aiGateway.sarvam.transcribeAudio({
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        });
        return res.json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
