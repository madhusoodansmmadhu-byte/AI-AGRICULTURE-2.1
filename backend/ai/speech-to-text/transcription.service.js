import { SarvamAIClient } from 'sarvamai';
import { createAppError } from '../../shared/services/json-store.service.js';

const MAX_AUDIO_BYTES = 512 * 1024; // 512 KB for <= 20s compressed speech
const ALLOWED_MIME_PREFIXES = new Map([
  ['audio/webm', 'question.webm'],
  ['audio/ogg', 'question.ogg'],
  ['audio/wav', 'question.wav'],
  ['audio/x-wav', 'question.wav'],
  ['audio/mp4', 'question.m4a'],
  ['audio/mpeg', 'question.mp3'],
]);

function normalizeMimeType(contentTypeHeader) {
  if (typeof contentTypeHeader !== 'string') return null;
  const base = contentTypeHeader.split(';')[0].trim().toLowerCase();
  return ALLOWED_MIME_PREFIXES.has(base) ? base : null;
}

/**
 * Sarvam Kannada Speech-to-Text Service.
 * Audio stays strictly in memory and is never persisted to disk.
 */
export class TranscriptionService {
  constructor({ sarvamFactory = null } = {}) {
    this.sarvamFactory = sarvamFactory;
  }

  async transcribe({ audioBuffer, contentType, language }) {
    if (language !== 'kn') {
      throw createAppError(400, 'invalid_language', 'Server STT transcription is restricted to Kannada (kn).');
    }

    const mimeType = normalizeMimeType(contentType);
    if (!mimeType) {
      throw createAppError(415, 'unsupported_audio_format', 'Unsupported audio format.');
    }
    if (!Buffer.isBuffer(audioBuffer) || audioBuffer.length === 0) {
      throw createAppError(400, 'empty_audio', 'Recorded audio is empty.');
    }
    if (audioBuffer.length > MAX_AUDIO_BYTES) {
      throw createAppError(413, 'audio_too_large', 'Audio exceeds maximum allowed recording size (512 KB).');
    }

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      throw createAppError(503, 'stt_not_configured', 'Sarvam speech recognition is not configured.');
    }

    const filename = ALLOWED_MIME_PREFIXES.get(mimeType);
    const client = typeof this.sarvamFactory === 'function'
      ? this.sarvamFactory(apiKey)
      : new SarvamAIClient({ apiSubscriptionKey: apiKey, timeoutInSeconds: 15 });

    const uploadFile = new File([audioBuffer], filename, { type: mimeType });
    let result;
    try {
      result = await client.speechToText.transcribe({
        file: uploadFile,
        model: 'saaras:v4',
        mode: 'transcribe',
        language_code: 'kn-IN',
      });
    } catch (error) {
      const status = error?.statusCode;
      if (status === 429) throw createAppError(429, 'rate_limited', 'Sarvam STT rate limited.');
      if (status === 402 || status === 403) throw createAppError(status, 'provider_credits_or_access', 'Sarvam access error.');
      if (status === 408 || error?.name === 'TimeoutError') throw createAppError(504, 'provider_timeout', 'Sarvam STT timed out.');
      throw createAppError(502, 'provider_error', 'Sarvam STT transcription failed.');
    }

    const transcript = typeof result?.transcript === 'string'
      ? result.transcript.trim().slice(0, 500)
      : '';
    if (!transcript) {
      throw createAppError(422, 'empty_transcript', 'No clear speech was detected in the recording.');
    }

    return {
      success: true,
      language: 'kn',
      transcript,
      provider: 'sarvam',
    };
  }
}

export { MAX_AUDIO_BYTES };
