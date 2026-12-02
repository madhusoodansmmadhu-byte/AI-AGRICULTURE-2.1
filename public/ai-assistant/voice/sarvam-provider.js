export const sarvamProvider = {
  async play(instruction, { signal, rate = 1, onStart }) {
    if (instruction?.language !== 'kn') return 'unavailable';
    const isDynamicResponse = Boolean(instruction?.responseId);
    const endpoint = isDynamicResponse ? '/api/ai/speak-response' : '/api/voice/synthesize';
    const body = isDynamicResponse
      ? { responseId: instruction.responseId, language: 'kn', portal: instruction.portal || 'common' }
      : { key: instruction.key, language: instruction.language };
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      return error?.name === 'AbortError' ? 'cancelled' : 'unavailable';
    }
    if (!response.ok) return 'unavailable';
    const blob = await response.blob().catch(() => null);
    if (!blob || !blob.size || signal.aborted) return signal.aborted ? 'cancelled' : 'unavailable';
    const url = URL.createObjectURL(blob);
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.playbackRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
      let finished = false;
      let timeout = setTimeout(() => finish('unavailable'), 4000);
      function finish(result) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        audio.onplaying = audio.onended = audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        URL.revokeObjectURL(url);
        resolve(result);
      }
      function cancel() { finish('cancelled'); }
      signal.addEventListener('abort', cancel, { once: true });
      audio.onplaying = () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => finish('unavailable'), 90_000);
        onStart?.({
          pause() { audio.pause(); clearTimeout(timeout); },
          resume() { audio.play().catch(() => finish('blocked')); },
        });
      };
      audio.onended = () => finish('ended');
      audio.onerror = () => finish('unavailable');
      audio.play().catch((error) => finish(error.name === 'NotAllowedError' ? 'blocked' : 'unavailable'));
    });
  },
};
