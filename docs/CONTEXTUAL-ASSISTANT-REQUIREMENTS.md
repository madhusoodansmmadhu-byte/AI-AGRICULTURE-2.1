# Phase 9: Context-Aware AI Agriculture Assistant Requirements

## Functional Goals

1. **Single Shared Drawer Across All Pages:** Every HTML page (`public/` — 40 pages total) exposes one shared `Ask AI` button that opens the accessible conversational drawer (`public/ai-assistant/assistant.js`, `conversation/chat-ui.js`).
2. **Page & Record Context Awareness:** Both portals push structured allowlisted UI state via `Assistant.updatePageContext(...)` (`vegetableId`, `listingId`, `bidId`, `requirementId`, `selectedPeriod`, `qualityGrade`, `draftQuantityKg`, `draftOfferPricePerKg`, `recognitionStatus`, `detectedVegetableId`, `confidenceScore`).
3. **Deterministic Local Answers First:** Unambiguous price, 7-day average, forecast, stock, bid total calculation, received-bid comparison (highest per-kg vs highest total value), dashboard count, and page-guidance questions resolve locally in `en`, `kn`, or `hi` without using cloud quota (`LocalAnswerService`).
4. **Guarded Cloud Reasoning:** Open-ended protected-page explanations call Gemini (`gemini-2.5-flash-lite` default) via `GeminiService` only when `AI_CLOUD_ENABLED=true` and `GEMINI_API_KEY` is configured.
5. **Strict Multilingual Voice Routing:**
   - **Kannada (`kn`):** Sarvam AI STT (`POST /api/ai/transcribe`, `saaras:v4`, `<= 512 KB`, `<= 20s` recording) and controlled server-issued `responseId` Sarvam TTS (`POST /api/ai/speak-response`, `bulbul:v3`).
   - **English (`en`) & Hindi (`hi`):** Browser `SpeechRecognition` (`en-IN` / `hi-IN`) for mic input and Browser `speechSynthesis` for dynamic answer playback (strictly blocked from calling Sarvam routes).

## Security, Privacy & Read-Only Guarantees

- Server always derives role (`farmer`, `buyer`, or `public`) from HTTP-only session cookies and verifies resource ownership before attaching context (`401`/`403` on unauthorized access).
- Aadhaar, mobile numbers, OTPs, and verification photos are never included in Gemini prompts (`stripSensitiveIdentifiers`).
- Prompt-injection strings, raw HTML (`<script>`), and non-allowlisted action URLs are sanitized (`response-validator.js`), and the assistant never mutates marketplace JSON records.
- Conversation history is bounded (`<= 6` turns, `30` min TTL) in server memory and cleared immediately on `POST /api/ai/clear` or farmer/buyer logout.
