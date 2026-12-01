# Phase 8 & Phase 9 Master Implementation Scope

## Authorized Combined Scope

- **Phase 8 — Local AI Vegetable Recognition:** Implement local browser-side classification using `@mediapipe/tasks-vision@^1.2.3` (`ImageClassifier` + WebAssembly) with a compatible trained `.tflite` classification model, dataset validation/splitting scripts, Google Colab training notebook, backend availability/manifest/SHA-256 verification (`VegetableRecognitionService`), and graceful fallback to camera capture + manual vegetable selection when the `.tflite` artifact is not yet installed.
- **Phase 9 — Context-Aware Multilingual AI Agriculture Assistant:** Implement a shared `Ask AI` conversational assistant across all 40 application HTML pages with deterministic local data/guidance answers first (`LocalAnswerService`), guarded Gemini REST fallback (`GeminiService`, default `gemini-2.5-flash-lite`) when enabled, role/session/ownership enforcement (`ConversationContextService`), Kannada Sarvam STT (`saaras:v4`) & controlled dynamic TTS (`bulbul:v3`), and English/Hindi browser Web Speech APIs.

## Hard Boundaries Preserved

- Existing Farmer Portal, Buyer Portal, authentication, isolated sessions, JSON storage coordination + recovery journal, and static voice guidance remain intact.
- `BlazeFace` (`public/ai-assistant/face-detection/detector.js`) remains strictly dedicated to face verification and is never used for vegetable classification.
- CSP stays locked (`script-src 'self' 'wasm-unsafe-eval'`, `style-src 'self'`, zero inline `style=""` attributes).
- No dummy `.tflite` weights are fabricated; missing trained weights are reported truthfully as `model_missing`.
