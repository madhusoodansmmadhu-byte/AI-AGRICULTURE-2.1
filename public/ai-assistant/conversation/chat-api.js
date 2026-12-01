export const ChatApi = {
  async status() {
    const res = await fetch('/api/ai/status', { credentials: 'same-origin' });
    if (!res.ok) throw new Error('status_failed');
    return res.json();
  },

  async chat(payload, { signal } = {}) {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error || 'chat_failed');
      err.status = res.status;
      err.code = data?.error || 'chat_failed';
      throw err;
    }
    return data;
  },

  async clear(portal) {
    const res = await fetch('/api/ai/clear', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portal }),
    });
    return res.ok;
  },

  async transcribeKannada(audioBlob, { portal, page, signal } = {}) {
    const params = new URLSearchParams({
      language: 'kn',
      portal: portal || 'common',
      page: page || 'language-selection',
    });
    const contentType = audioBlob.type || 'audio/webm';
    const res = await fetch(`/api/ai/transcribe?${params.toString()}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': contentType },
      body: audioBlob,
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error || 'transcription_failed');
      err.status = res.status;
      err.code = data?.error || 'transcription_failed';
      throw err;
    }
    return data;
  },
};
