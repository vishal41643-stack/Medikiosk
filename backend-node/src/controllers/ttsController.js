import { logger } from "../config/logger.js";

export function createTtsController({ aiGateway }) {
  return {
    async synthesize(req, res, next) {
      try {
        const { text, language_code, voice, gender, output_format } =
          req.validatedBody;

        if (typeof aiGateway.tts.synthesizeStream === "function") {
          const startTime = Date.now();
          const { stream, voice: resolvedVoice, contentType, filename } =
            aiGateway.tts.synthesizeStream({
              text,
              language_code,
              voice,
              gender,
              output_format,
            });

          const iterator = stream[Symbol.asyncIterator]();
          let firstResult;
          try {
            firstResult = await iterator.next();
          } catch (err) {
            return next(err);
          }

          if (firstResult.done) {
            return res.status(502).json({ detail: "Edge TTS returned empty audio stream" });
          }

          res.setHeader("Content-Type", contentType || "audio/mpeg");
          res.setHeader(
            "Content-Disposition",
            `inline; filename="${filename || "speech.mp3"}"`
          );
          res.setHeader("X-Accel-Buffering", "no");
          res.flushHeaders?.();

          let totalBytes = 0;
          try {
            const writeChunk = (buf) => {
              if (!res.writableEnded && !res.destroyed) {
                totalBytes += buf.length;
                res.write(buf);
              }
            };

            writeChunk(firstResult.value);

            while (!res.writableEnded && !res.destroyed) {
              const step = await iterator.next();
              if (step.done) break;
              writeChunk(step.value);
            }

            if (!res.writableEnded && !res.destroyed) {
              res.end();
            }

            logger.info(
              {
                service: "edge-tts-stream",
                language_code,
                voice: resolvedVoice,
                bytes: totalBytes,
                durationMs: Date.now() - startTime,
              },
              "Edge TTS chunk streaming finished"
            );
          } catch (err) {
            logger.warn(
              { service: "edge-tts-stream", language_code, err: err?.message },
              "Edge TTS stream interrupted"
            );
            if (!res.writableEnded && !res.destroyed) {
              res.end();
            }
          } finally {
            if (typeof iterator.return === "function") {
              try {
                await iterator.return();
              } catch {
                // ignore cleanup errors
              }
            }
          }
          return;
        }

        const { audioBuffer, contentType, filename } =
          await aiGateway.tts.synthesize({
            text,
            language_code,
            voice,
            gender,
            output_format,
          });

        res.setHeader("Content-Type", contentType || "audio/mpeg");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${filename || "speech.mp3"}"`
        );
        return res.status(200).send(audioBuffer);
      } catch (err) {
        return next(err);
      }
    },
  };
}
