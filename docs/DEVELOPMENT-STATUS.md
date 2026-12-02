# Development status

AI Agriculture verified progress and verification record.

## Current delivery, AgriOrganic UI 2.0

The authorized UI-1 through UI-10 redesign is complete for all 42 existing pages and the generated demo wallet receipt. This includes 2 common pages, 8 authentication/entry and 12 protected workspace pages for each role. The [implementation record and file manifest](UI-REDESIGN-IMPLEMENTATION.md), [testing record](UI-REDESIGN-TESTING.md) and [batch handover](DEVELOPMENT-HANDOVER.md) are the current references.

- The baseline passed 39/39 tests. The final Node suite passed 42/42. The three-language headless matrix covered 882 distinct layouts with the real registration, marketplace and wallet interfaces.
- All 77 data files matched the original hashes. The installed dependencies, lockfile, models, original references, security middleware and existing financial rules were preserved.
- Vegetable inference remains partial pending the trained classifier. The receipt is printable and downloadable HTML. Invoice lists, reports and PDF/CSV generation remain pending. No placeholder routes or export links were introduced.
- **Next task** is physical-device camera, microphone, speaker and accessibility verification. Record device, locale and outcome separately. Live services were not enabled for the redesign.

## Historical status at the end of Phase 10

- **Current authorized scope:** Stages 1–14F (Farmer Portal), B1–B7 (Buyer Portal & Marketplace Integration), Phase 8 (MediaPipe Vegetable Recognition pipeline & browser runtime), Phase 9 (Context-Aware Multilingual AI Agriculture Assistant), and Phase 10 W1–W9 (Complete Farmer & Buyer Digital Wallet System).
- **Farmer Portal status:** Preserved and extended (`12` HTML pages including `wallet.html`; `scan-vegetable.html` includes MediaPipe runtime & manual fallback; dashboard includes **My Wallet** & settled wallet earnings/withdrawals).
- **Buyer Portal status:** Preserved and extended (`20` HTML entry/portal pages including `wallet.html`; `place-bid.html` includes available/reserved/shortage wallet preview & atomic reservation; dashboard includes **My Wallet**).
- **Phase 8 status:** **Partially implemented (trained `.tflite` model not yet present).** Dataset validation/splitting pipeline (`training/vegetable-classifier/prepare-dataset.py`), Colab training notebook (`training-notebook.ipynb`), backend SHA-256/manifest validation (`VegetableRecognitionService`), CSP `'wasm-unsafe-eval'`, lazy browser runtime (`vegetable-classifier.js`), and graceful manual fallback are implemented and automated-tested. Supplying real training images and exporting `public/models/vegetable_classifier.tflite` from Google Colab remains pending.
- **Phase 9 status:** **Implemented & automated-verified with mocked Gemini/Sarvam providers.** Shared `Ask AI` drawer across pages, deterministic local answers (`kn`/`en`/`hi`) including read-only wallet Q&A, guarded Gemini Flash-Lite fallback, session/ownership isolation, PII/HTML sanitization, Kannada Sarvam STT (`saaras:v4`) & controlled in-memory `responseId` TTS (`bulbul:v3`), and English/Hindi Web Speech APIs pass automated tests.
- **Phase 10 Wallet status:** **Implemented & automated-verified (`W1`–`W9`).** Shared integer-paise wallet system (`backend/wallet/`), unified 10-store `CoordinatedStoreGroup` + recovery journal, zero-balance startup/registration initialization, demo Buyer recharge, simulated Farmer withdrawal, atomic bid reservations, automatic settlement on bid acceptance, rejection/closure/invalidation release, legacy pre-wallet compatibility, downloadable demo receipts, notifications, and 3-language support pass all wallet & regression tests. Live device audio/speaker & manual UI checks remain pending.
- **Automated suite total:** **39/39** tests passing (`tests/stage4.test.js`, `tests/farmer/stage5.test.js`, `tests/farmer/portal.test.js`, `tests/buyer/portal.test.js`, `tests/ai/phase8.test.js`, `tests/ai/phase9.test.js`, `tests/wallet/wallet.test.js`).

## Verified stage summary

| Stage / Batch | Scope | Verified status | Key deliverables |
| --- | --- | --- | --- |
| Stage 0–4D | Foundation, language/portal selection, shared design system & centralized voice assistant (Sarvam `kn` + Web Speech `en`/`hi`) | Completed & Verified | `public/index.html`, `public/common/pages/portal-selection.html`, `public/design-system/`, `public/ai-assistant/`, `backend/ai/voice/` |
| Stage 5 | Farmer registration, demo Aadhaar + Camera / Simulated OTP, persistent login | Completed & Verified (automated) | `data/private/demo-identities.json`, `backend/farmer/`, `public/farmer/pages/`, `tests/farmer/stage5.test.js` |
| Stage 6–14F | Complete Farmer Portal (11 pages, 7-veg catalog, market analysis, listings, bids, requirements, transactions, notifications, voice) | Completed & Automated-Tested | `backend/agriculture/`, `backend/marketplace/`, `public/farmer/`, `tests/farmer/portal.test.js` |
| B1–B7 (Buyer) | Complete Buyer Portal & Farmer–Buyer Integration (19 HTML routes/pages, buyer auth `BUY004`–`BUY007`, dashboard, marketplace, market analysis, bidding, My Bids, Purchase History, My Requirements & Farmer Responses, Profile, Notifications, `kn`/`en`/`hi` localization & voice, unified `CoordinatedStoreGroup` + recovery journal) | Implemented & Automated-Tested; Manual browser/speaker checks pending | `data/private/buyer-demo-identities.json`, `backend/buyer/`, `backend/marketplace/services/marketplace.service.js`, `backend/shared/services/json-store.service.js`, `public/buyer/`, `public/locales/buyer/`, `tests/buyer/portal.test.js` |
| Phase 8 | Local MediaPipe `ImageClassifier` runtime, Colab training notebook, dataset prep script, SHA-256 manifest validator, scanner UI & manual fallback (`BlazeFace` excluded) | Partially Implemented (`model_missing` until owner trains `.tflite` in Colab) | `training/vegetable-classifier/`, `public/models/vegetable-classifier-manifest.json`, `backend/ai/vegetable-recognition/vegetable-recognition.service.js`, `public/farmer/js/vegetable-classifier.js`, `tests/ai/phase8.test.js` |
| Phase 9 | Shared `Ask AI` drawer across 40 HTML pages, deterministic local Q&A, guarded Gemini `gemini-2.5-flash-lite` integration, `401`/`403` isolation, PII/HTML sanitization, Kannada Sarvam STT/TTS, `en`/`hi` Web Speech | Implemented & Automated-Verified (`35/35` total tests passing with mocked cloud/speech providers) | `backend/ai/conversation/`, `backend/ai/providers/gemini.service.js`, `backend/ai/speech-to-text/`, `backend/ai/voice/dynamic-speech.service.js`, `public/ai-assistant/conversation/`, `public/ai-assistant/speech-input/`, `tests/ai/phase9.test.js` |

## Security & consistency guarantees verified

1. **Loopback enforcement:** `server.js` rejects non-loopback `HOST` when `DEMO_MODE=true`.
2. **Independent role sessions:** `agri_farmer_session` (`data/private/sessions.json`) and `agri_buyer_session` (`data/private/buyer-sessions.json`) are strictly isolated; cross-role requests return `401`; logging out one role preserves the other; when both sessions exist, `public/design-system/js/ui.js` preserves portal selection.
3. **Challenge role/purpose binding:** `DemoVerificationService` enforces `role` (`farmer`/`buyer`) and `purpose` (`registration`/`login`) and linked `demoMobile` checks for buyers.
4. **Unified JSON storage coordination & recovery journal:** `MarketplaceService` coordinates all six shared `data/marketplace/` stores (`listings`, `bids`, `requests`, `responses`, `transactions`, `notifications`) under one `CoordinatedStoreGroup` with atomic writes and `.coord-recovery-journal.json` snapshot recovery.
5. **Immutable profile & privacy protections:** `PATCH /api/buyer/profile` preserves `buyerId`, `demoAadhaar`, `mobile`, verification flags, and `createdAt`; public marketplace payloads omit private farmer/buyer Aadhaar, mobile, and photograph fields.
6. **Strict voice routing:** Kannada uses Sarvam AI only (`data/audio-cache/`, allowlisted keys across `buyer`, `farmer`, `common`); English and Hindi use Browser Web Speech API only.

## Historical Buyer stage regression results

All **27/27** tests pass (`tests/stage4.test.js`, `tests/farmer/stage5.test.js`, `tests/farmer/portal.test.js`, `tests/buyer/portal.test.js`):
- Buyer B1 auth (`BUY004`–`BUY007`, linked mobile check, simulated OTP, login, duplicate prevention, session isolation).
- Buyer B2 dashboard zero state and live counters.
- Buyer B3–B6 End-to-End Scenarios A & B (100 kg Tomato listing -> 40 kg @ ₹52/kg bid -> ₹2,080 single shared transaction -> 60 kg remaining stock; Buyer requirement -> Farmer response -> Buyer bid -> Acceptance; concurrent bid acceptance without overselling; rejection stock preservation; Garlic compatibility; edit/close requirement preserving responses; cross-account `403` isolation; profile sync; restart persistence).
- `CoordinatedStoreGroup` recovery journal restoration test.
- All 19 Buyer HTML entry/portal paths (`200`, `data-portal="buyer"`, zero inline `style=""`), 3-language `kn`/`en`/`hi` parity, and strict voice routing.

## Manual checks recorded at Phase 10

The current status of these checks appears in [redesign verification](UI-REDESIGN-TESTING.md#remaining-verification).

1. Interactive walkthrough across mobile (`320px`/`375px`), tablet (`768px`), and desktop (`1280px`) viewports for all Buyer & Farmer Portal pages (sidebar, bottom nav, SVG charts, bid steppers, modals, assistant panel).
2. Live Kannada Sarvam audio playback (`SARVAM_API_KEY` in `.env`) and English/Hindi Web Speech API playback through device speakers, including play/mute/replay/speed controls.
3. Browser close/reopen persistent auto-login across server restarts and independent multi-profile Farmer + Buyer testing.
4. Physical camera permission and live preview on Farmer `scan-vegetable.html` and `face-verification.html`.
