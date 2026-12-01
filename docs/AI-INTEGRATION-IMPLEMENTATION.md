# Phase 8 & 9 Technical Implementation Reference

## Backend Architecture (`backend/ai/`)

- **Vegetable Recognition:**
  - `backend/ai/vegetable-recognition/vegetable-recognition.service.js`: Verifies `public/models/vegetable_classifier.tflite` (or `VEGETABLE_MODEL_PATH`), `public/models/vegetable-classifier-manifest.json`, and SHA-256 digest without invoking or exposing `BlazeFace`.
- **Conversational AI (`backend/ai/conversation/`):**
  - `context.service.js`: Resolves role from cookies (`agri_farmer_session`, `agri_buyer_session`), gates public pages vs protected portal pages, enforces listing/bid/requirement ownership, and injects live catalog/analysis/bid comparison summaries.
  - `local-answer.service.js`: Handles `en`/`kn`/`hi` deterministic answers (`local-data`, `local-guidance`).
  - `response-validator.js`: Strips Aadhaar/mobile patterns, removes HTML tags, and filters `suggestedActions` through an internal URL allowlist.
  - `conversation.service.js` & `conversation.controller.js`: Coordinates local-first -> Gemini fallback, bounded per-owner memory (`MAX_TURNS = 6`), `responseId` registration, and graceful error/quota fallback (`warnings[]`).
  - `conversation.routes.js`: `GET /api/ai/status`, `POST /api/ai/chat`, `POST /api/ai/clear`, `POST /api/ai/speak-response`.
- **Cloud & Speech Providers:**
  - `backend/ai/providers/gemini.service.js`: Native `fetch` to Gemini REST `generateContent` using `x-goog-api-key` header (never URL query parameter).
  - `backend/ai/speech-to-text/transcription.service.js` & `transcription.routes.js`: Mounted before `express.json({ limit: '16kb' })` in `backend/app.js`; accepts `express.raw` `<= 512 KB` audio (`audio/webm`, `ogg`, `wav`, `mp4`, `mpeg`) for `language=kn` only via Sarvam `saaras:v4`.
  - `backend/ai/voice/dynamic-speech.service.js`: Owner-scoped, TTL-bounded (`15` min) in-memory `responseId` registry & WAV cache (`kn` only) using Sarvam `bulbul:v3` so private conversational audio never hits `data/audio-cache/`.

## Frontend Modules (`public/`)

- `public/farmer/js/vegetable-classifier.js` & `public/farmer/js/scan-vegetable.js`: Lazy loads `/vendor/mediapipe/vision_bundle.mjs` + `/vendor/mediapipe/wasm`, runs transient canvas classification, shows `#recognition-result-card` or uncertainty guidance, and releases resources on unload.
- `public/ai-assistant/conversation/`: `page-context.js`, `chat-api.js`, `conversation-manager.js`, `chat-ui.js`.
- `public/ai-assistant/speech-input/`: `microphone.js` (20s Kannada recorder), `speech-recognition.js` (`en-IN` / `hi-IN`).
- `public/ai-assistant/assistant.js`: Initializes both existing static guidance bar and shared `Ask AI` drawer across all 40 HTML pages; suppresses auto-announcements while conversation or microphone input is active.
- `public/locales/common/{en,kn,hi}.json` (`ai.*` keys) & `public/locales/farmer/{en,kn,hi}.json` (`farmer.scan.*` keys).
