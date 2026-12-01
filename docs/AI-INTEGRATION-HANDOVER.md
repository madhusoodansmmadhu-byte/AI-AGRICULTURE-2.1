# Phase 8 & 9 AI Integration Handover

## Implemented & Automated-Verified Components

- **Phase 8 Pipeline & Browser Runtime Ready (Model Missing):** Complete dataset validator/splitter (`training/vegetable-classifier/prepare-dataset.py`), Colab training notebook (`training-notebook.ipynb`), backend SHA-256/manifest validation (`VegetableRecognitionService`), CSP `'wasm-unsafe-eval'`, lazy MediaPipe `ImageClassifier` client (`vegetable-classifier.js`), and graceful manual fallback on `scan-vegetable.html`.
- **Phase 9 Context-Aware Assistant (Local + Mocked Cloud/Speech Verified):** Full backend API (`/api/ai/status`, `/api/ai/chat`, `/api/ai/clear`, `/api/ai/speak-response`, `/api/ai/transcribe`), deterministic local Q&A in `kn`/`en`/`hi`, guarded Gemini Flash-Lite client, Kannada Sarvam STT/TTS routing, English/Hindi Browser Web Speech routing, and shared `Ask AI` UI drawer across all 40 pages.
- **Automated Test Coverage (`npm.cmd test`):** `35/35` automated tests pass (27 prior + 5 Phase 8 tests + 3 Phase 9 test suites using isolated temp stores and mocked Gemini/Sarvam/MediaPipe runtimes).

## Environment Configuration (`.env.example`)

- `GEMINI_MODEL=gemini-2.5-flash-lite`
- `AI_CONVERSATION_ENABLED=true`
- `AI_CLOUD_ENABLED=false` (set `true` with `GEMINI_API_KEY` for live free-tier cloud explanations)
- `AI_LOCAL_ANSWERS_ENABLED=true`
- `SARVAM_API_KEY` (already used for Kannada static TTS; also powers Kannada STT and dynamic TTS)

## Remaining Actions Requiring Physical Hardware / External Accounts

1. **Train & Export `.tflite` Model:** Supply real vegetable images under `training/vegetable-classifier/dataset/raw/`, run `prepare-dataset.py`, run `training-notebook.ipynb` in Google Colab, place `vegetable_classifier.tflite` under `public/models/`, and update `vegetable-classifier-manifest.json`.
2. **Manual Device Verification:** Test live rear camera capture + MediaPipe inference on `scan-vegetable.html`, live Gemini API responses with `AI_CLOUD_ENABLED=true`, live Kannada microphone recording -> Sarvam STT -> Sarvam audio playback, and live English/Hindi Web Speech recognition + synthesis.
