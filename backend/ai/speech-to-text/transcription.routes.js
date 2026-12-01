import express from 'express';
import { MAX_AUDIO_BYTES } from './transcription.service.js';

export function createTranscriptionRouter({ transcriptionService, contextService }) {
  const router = express.Router();

  const rawAudioParser = express.raw({
    type: ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/mpeg'],
    limit: MAX_AUDIO_BYTES,
  });

  router.post('/transcribe', rawAudioParser, async (request, response) => {
    try {
      const language = typeof request.query?.language === 'string' ? request.query.language.trim() : '';
      const portal = typeof request.query?.portal === 'string' ? request.query.portal.trim() : 'common';
      const page = typeof request.query?.page === 'string' ? request.query.page.trim() : 'language-selection';

      await contextService.resolveContext(request, { portal, page });

      const result = await transcriptionService.transcribe({
        audioBuffer: request.body,
        contentType: request.headers['content-type'],
        language,
      });
      return response.json(result);
    } catch (error) {
      if (error?.type === 'entity.too.large' || error?.status === 413) {
        return response.status(413).json({ error: 'audio_too_large' });
      }
      const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
      return response.status(status).json({ error: error?.code ?? 'transcription_failed' });
    }
  });

  router.use((error, _request, response, next) => {
    if (error?.type === 'entity.too.large' || error?.status === 413) {
      return response.status(413).json({ error: 'audio_too_large' });
    }
    return next(error);
  });

  return router;
}
