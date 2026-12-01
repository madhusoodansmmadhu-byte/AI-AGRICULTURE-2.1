import crypto from 'node:crypto';
import { SarvamAIClient } from 'sarvamai';
import { createAppError } from '../../shared/services/json-store.service.js';

const DEFAULT_RESPONSE_TTL_MS = 15 * 60 * 1000;
const MAX_STORED_RESPONSES = 80;
const MAX_AUDIO_CACHE = 30;

/**
 * Controlled Dynamic Kannada Speech Service for Phase 9 Assistant answers.
 * Accepts only an authorized server-issued responseId (never arbitrary raw text)
 * and keeps audio strictly in bounded short-lived memory (not data/audio-cache/).
 */
export class DynamicSpeechService {
  constructor({
    ttlMs = DEFAULT_RESPONSE_TTL_MS,
    sarvamFactory = null,
  } = {}) {
    this.ttlMs = ttlMs;
    this.sarvamFactory = sarvamFactory;
    this.responses = new Map();
    this.audioCache = new Map();
    this.pending = new Map();
  }

  #pruneExpired() {
    const now = Date.now();
    for (const [id, entry] of this.responses.entries()) {
      if (entry.expiresAt <= now) {
        this.responses.delete(id);
        this.audioCache.delete(id);
      }
    }
  }

  registerResponse({ role, ownerId, language, text }) {
    this.#pruneExpired();
    const responseId = crypto.randomBytes(16).toString('hex');
    const now = Date.now();
    this.responses.set(responseId, {
      responseId,
      role,
      ownerId,
      language,
      text: String(text || '').slice(0, 1200),
      createdAt: now,
      expiresAt: now + this.ttlMs,
    });

    while (this.responses.size > MAX_STORED_RESPONSES) {
      const oldestKey = this.responses.keys().next().value;
      this.responses.delete(oldestKey);
      this.audioCache.delete(oldestKey);
    }
    return responseId;
  }

  clearOwnerResponses(role, ownerId) {
    for (const [id, entry] of this.responses.entries()) {
      if (entry.role === role && entry.ownerId === ownerId) {
        this.responses.delete(id);
        this.audioCache.delete(id);
      }
    }
  }

  async synthesizeResponse({ responseId, language, role, ownerId }) {
    this.#pruneExpired();
    if (language !== 'kn') {
      throw createAppError(400, 'invalid_language', 'Dynamic server speech is restricted to Kannada (kn).');
    }
    if (typeof responseId !== 'string' || !responseId.trim()) {
      throw createAppError(400, 'invalid_response_id', 'Valid responseId is required.');
    }

    const entry = this.responses.get(responseId.trim());
    if (!entry) {
      throw createAppError(404, 'response_not_found', 'Assistant response has expired or does not exist.');
    }
    if (Date.now() > entry.expiresAt) {
      this.responses.delete(entry.responseId);
      this.audioCache.delete(entry.responseId);
      throw createAppError(410, 'response_expired', 'Assistant response has expired.');
    }
    if (entry.role !== role || entry.ownerId !== ownerId) {
      throw createAppError(403, 'forbidden_response', 'You do not have access to speak this response.');
    }
    if (entry.language !== 'kn') {
      throw createAppError(400, 'language_mismatch', 'Response language does not match requested Kannada speech.');
    }

    const cached = this.audioCache.get(entry.responseId);
    if (cached && cached.length > 0) {
      return { audio: cached, mime: 'audio/wav' };
    }

    if (this.pending.has(entry.responseId)) {
      return this.pending.get(entry.responseId);
    }

    const task = this.#generate(entry);
    this.pending.set(entry.responseId, task);
    try {
      return await task;
    } finally {
      this.pending.delete(entry.responseId);
    }
  }

  async #generate(entry) {
    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      throw createAppError(503, 'voice_not_configured', 'Sarvam voice service is not configured.');
    }

    const client = typeof this.sarvamFactory === 'function'
      ? this.sarvamFactory(apiKey)
      : new SarvamAIClient({ apiSubscriptionKey: apiKey, timeoutInSeconds: 12 });

    let result;
    try {
      result = await client.textToSpeech.convert({
        text: entry.text,
        language_code: 'kn-IN',
        model: 'bulbul:v3',
        speaker: 'shubh',
        pace: 0.85,
        output_audio_codec: 'wav',
      });
    } catch (error) {
      const status = error?.statusCode;
      if (status === 429) throw createAppError(429, 'rate_limited', 'Sarvam TTS rate limited.');
      if (status === 402 || status === 403) throw createAppError(status, 'provider_credits_or_access', 'Sarvam access error.');
      if (status === 408 || error?.name === 'TimeoutError') throw createAppError(504, 'provider_timeout', 'Sarvam TTS timed out.');
      throw createAppError(502, 'provider_error', 'Sarvam TTS failed.');
    }

    const base64 = result?.audios?.[0] ?? result?.data?.audios?.[0];
    if (typeof base64 !== 'string' || !base64) {
      throw createAppError(502, 'provider_empty_audio', 'Empty audio returned from Sarvam.');
    }
    const audio = Buffer.from(base64, 'base64');
    if (!audio.length) {
      throw createAppError(502, 'provider_empty_audio', 'Empty audio buffer.');
    }

    this.audioCache.set(entry.responseId, audio);
    while (this.audioCache.size > MAX_AUDIO_CACHE) {
      const oldestKey = this.audioCache.keys().next().value;
      this.audioCache.delete(oldestKey);
    }
    return { audio, mime: 'audio/wav' };
  }
}
