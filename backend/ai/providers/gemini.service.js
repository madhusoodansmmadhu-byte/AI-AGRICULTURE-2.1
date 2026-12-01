import { createAppError } from '../../shared/services/json-store.service.js';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const DEFAULT_TIMEOUT_MS = 15_000;

export class GeminiService {
  constructor({
    fetchImpl = globalThis.fetch,
    apiKey = undefined,
    model = undefined,
    timeoutMs = undefined,
  } = {}) {
    this.fetchImpl = fetchImpl;
    this.explicitApiKey = apiKey;
    this.explicitModel = model;
    this.explicitTimeoutMs = timeoutMs;
  }

  getModel() {
    const raw = this.explicitModel ?? process.env.GEMINI_MODEL;
    return typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_GEMINI_MODEL;
  }

  getTimeoutMs() {
    const n = Number(this.explicitTimeoutMs ?? process.env.AI_REQUEST_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
    return Number.isFinite(n) && n >= 1000 && n <= 60_000 ? n : DEFAULT_TIMEOUT_MS;
  }

  isCloudEnabled() {
    return process.env.AI_CLOUD_ENABLED === 'true';
  }

  hasApiKey() {
    const key = this.explicitApiKey ?? process.env.GEMINI_API_KEY;
    return typeof key === 'string' && key.trim().length > 0;
  }

  async generateContextualAnswer({ systemInstruction, history = [], userPrompt }) {
    if (!this.isCloudEnabled()) {
      throw createAppError(503, 'ai_cloud_disabled', 'External Gemini processing is disabled.');
    }
    const apiKey = this.explicitApiKey ?? process.env.GEMINI_API_KEY;
    if (typeof apiKey !== 'string' || !apiKey.trim()) {
      throw createAppError(503, 'missing_api_key', 'Gemini API key is not configured.');
    }

    const model = this.getModel();
    const timeoutMs = this.getTimeoutMs();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const contents = [
      ...history.map((turn) => ({
        role: turn.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(turn.text || '').slice(0, 1000) }],
      })),
      {
        role: 'user',
        parts: [{ text: String(userPrompt || '').slice(0, 4000) }],
      },
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
      response = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 320,
          },
        }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw createAppError(504, 'provider_timeout', 'Gemini request timed out.');
      }
      throw createAppError(502, 'network_unavailable', 'Unable to reach Gemini service.');
    } finally {
      clearTimeout(timer);
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = String(payload?.error?.message || '').toLowerCase();
      if (response.status === 401 || response.status === 403 || msg.includes('api key')) {
        throw createAppError(502, 'invalid_api_key', 'Gemini API key was rejected.');
      }
      if (response.status === 404 || msg.includes('not found')) {
        throw createAppError(502, 'model_unavailable', 'Configured Gemini model is unavailable.');
      }
      if (response.status === 429) {
        if (msg.includes('quota') || msg.includes('resource_exhausted')) {
          throw createAppError(429, 'quota_exhausted', 'Gemini free quota limit reached.');
        }
        throw createAppError(429, 'rate_limited', 'Gemini rate limit reached. Please wait briefly.');
      }
      throw createAppError(502, 'provider_error', 'Gemini request failed.');
    }

    const candidate = payload?.candidates?.[0];
    if (candidate?.finishReason === 'SAFETY') {
      throw createAppError(422, 'safety_blocked', 'Response was filtered by provider safety policy.');
    }
    const text = candidate?.content?.parts
      ?.map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('')
      .trim();
    if (!text) {
      throw createAppError(502, 'provider_empty_response', 'Gemini returned an empty response.');
    }

    return { text, model };
  }
}
