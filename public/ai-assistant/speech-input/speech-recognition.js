import { languages } from '../config/assistant-config.js';

export class BrowserSpeechInput {
  constructor() {
    this.recognition = null;
    this.active = false;
  }

  isSupported() {
    return Boolean(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);
  }

  isListening() {
    return this.active;
  }

  start({ language = 'en', onResult, onError, onEnd } = {}) {
    const RecognitionCtor = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      onError?.('unsupported_speech_recognition');
      return false;
    }
    this.cancel();

    const recognition = new RecognitionCtor();
    recognition.lang = languages[language]?.locale || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    this.recognition = recognition;
    this.active = true;

    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        onResult?.(transcript);
      } else {
        onError?.('empty_transcript');
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error === 'not-allowed' ? 'mic_permission_denied' : 'speech_recognition_error';
      this.active = false;
      onError?.(code);
    };

    recognition.onend = () => {
      this.active = false;
      this.recognition = null;
      onEnd?.();
    };

    try {
      recognition.start();
      return true;
    } catch {
      this.active = false;
      this.recognition = null;
      onError?.('speech_recognition_error');
      return false;
    }
  }

  stop() {
    if (this.recognition && this.active) {
      try { this.recognition.stop(); } catch {}
    }
  }

  cancel() {
    this.active = false;
    if (this.recognition) {
      try { this.recognition.abort(); } catch {}
      this.recognition = null;
    }
  }
}
