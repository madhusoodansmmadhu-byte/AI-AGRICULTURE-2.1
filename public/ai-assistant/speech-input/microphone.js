import { ChatApi } from '../conversation/chat-api.js';

const PREFERRED_MIMES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

function selectMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const mime of PREFERRED_MIMES) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export class KannadaMicrophoneRecorder {
  constructor({ maxSeconds = 20 } = {}) {
    this.maxSeconds = maxSeconds;
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
    this.timer = null;
    this.abortController = null;
    this.cancelled = false;
  }

  isSupported() {
    return Boolean(
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined',
    );
  }

  isRecording() {
    return Boolean(this.recorder && this.recorder.state === 'recording');
  }

  async start({ onAutoStop } = {}) {
    if (!this.isSupported()) {
      const err = new Error('unsupported_microphone');
      err.code = 'unsupported_microphone';
      throw err;
    }
    this.cleanup();
    this.cancelled = false;
    this.chunks = [];

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: false,
      });
    } catch (err) {
      const error = new Error(err?.name === 'NotAllowedError' ? 'mic_permission_denied' : 'mic_unavailable');
      error.code = err?.name === 'NotAllowedError' ? 'mic_permission_denied' : 'mic_unavailable';
      throw error;
    }

    const mimeType = selectMimeType();
    this.recorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType, audioBitsPerSecond: 32_000 })
      : new MediaRecorder(this.stream);

    this.recorder.addEventListener('dataavailable', (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    });

    this.recorder.start(250);
    this.timer = setTimeout(() => {
      if (this.isRecording()) {
        onAutoStop?.();
      }
    }, this.maxSeconds * 1000);
  }

  async stopAndTranscribe({ portal, page } = {}) {
    if (!this.recorder) return null;
    clearTimeout(this.timer);
    this.timer = null;

    const recorder = this.recorder;
    const blob = await new Promise((resolve) => {
      if (recorder.state === 'inactive') {
        resolve(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }));
        return;
      }
      recorder.addEventListener('stop', () => {
        resolve(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }));
      }, { once: true });
      try { recorder.stop(); } catch { resolve(new Blob()); }
    });

    this.#releaseStream();
    this.recorder = null;

    if (this.cancelled || !blob.size) {
      return null;
    }

    this.abortController = new AbortController();
    try {
      return await ChatApi.transcribeKannada(blob, {
        portal,
        page,
        signal: this.abortController.signal,
      });
    } finally {
      this.abortController = null;
      this.chunks = [];
    }
  }

  cancel() {
    this.cancelled = true;
    clearTimeout(this.timer);
    this.timer = null;
    this.abortController?.abort();
    this.abortController = null;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try { this.recorder.stop(); } catch {}
    }
    this.#releaseStream();
    this.recorder = null;
    this.chunks = [];
  }

  cleanup() {
    this.cancel();
  }

  #releaseStream() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try { track.stop(); } catch {}
      }
      this.stream = null;
    }
  }
}
