function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({ error: error?.code ?? 'request_failed' });
}

export function createConversationController({ conversationService, dynamicSpeechService }) {
  return {
    status(_request, response) {
      return response.json(conversationService.getStatus());
    },

    async chat(request, response) {
      try {
        const result = await conversationService.chat({
          request,
          body: request.body ?? {},
        });
        return response.json(result);
      } catch (error) {
        return handleError(response, error);
      }
    },

    async clear(request, response) {
      try {
        const portal = typeof request.body?.portal === 'string' ? request.body.portal : 'common';
        const { role, ownerId } = await conversationService.resolveSessionIdentity(request, portal);
        conversationService.clearByOwner(role, ownerId);
        return response.json({ ok: true });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async speakResponse(request, response) {
      try {
        const { responseId, language, portal } = request.body ?? {};
        const { role, ownerId } = await conversationService.resolveSessionIdentity(request, portal);
        const result = await dynamicSpeechService.synthesizeResponse({
          responseId,
          language,
          role,
          ownerId,
        });
        response.set({
          'Cache-Control': 'no-store',
          'Content-Type': result.mime,
          'Content-Length': String(result.audio.length),
        });
        return response.send(result.audio);
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}
