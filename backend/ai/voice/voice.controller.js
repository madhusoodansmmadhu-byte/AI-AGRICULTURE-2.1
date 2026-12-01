export function synthesizeVoice(service) {
  return async (request, response) => {
    const { key, language } = request.body ?? {};
    if (typeof key !== 'string' || key.length > 128) {
      return response.status(400).json({ error: 'invalid_instruction' });
    }
    if (language !== 'kn') {
      return response.status(400).json({ error: 'invalid_language' });
    }
    try {
      const result = await service.synthesize(key, language);
      response.set({
        'Cache-Control': 'private, max-age=300',
        'Content-Type': result.mime,
        'Content-Length': String(result.audio.length),
      });
      return response.send(result.audio);
    } catch (error) {
      const status = error.status ?? 502;
      return response.status(status).json({ error: error.code ?? 'voice_unavailable' });
    }
  };
}
