# AI Agriculture 🌱

**Connecting Farmers, Buyers and Technology**

A multilingual agricultural marketplace prototype designed to help farmers advertise produce, compare demo market prices, connect directly with buyers, negotiate offers and manage transactions. The complete target architecture adds local AI vegetable recognition, contextual voice assistance, simulated digital wallets and automated invoices and reports.

> **Development status:** Source audit of `AI AGRI HACK 2(1).zip` (5,840 archive entries, including dependencies) confirms the core Farmer/Buyer portals, marketplace and static multilingual guidance. The handover reports **27/27 tests passing**; tests were not rerun for this README. The archive does not contain a trained vegetable classifier, Phase 9 conversational implementation, Phase 10 wallet or Phase 11 document services. Those are approved target modules, not verified completed features. The current local workspace may be newer. All authentication and money movements are simulated; market and weather data are synthetic. No claim of production readiness is made.

## Problem statement and proposed solution

Farmers may face language barriers, fragmented access to buyers and limited visibility into market prices. Buyers need to discover suitable produce and compare price, quantity and quality. Manual negotiation and record keeping can produce inconsistent stock, payment and transaction information.

AI Agriculture combines a single shared marketplace with multilingual guidance, statistical market analysis, optional local computer vision, contextual AI support, coordinated simulated settlement and document automation. Its goal is to demonstrate a transparent end-to-end workflow, not to guarantee better sale prices or eliminate all intermediaries.

## Contents — exactly 12 functional modules

1. [Application foundation, UI and navigation](#module-01)
2. [Multilingual interface and automatic voice guidance](#module-02)
3. [Farmer registration and authentication](#module-03)
4. [Buyer registration and authentication](#module-04)
5. [Farmer dashboard, vegetable selling and listings](#module-05)
6. [Agricultural data and market-price intelligence](#module-06)
7. [Buyer dashboard and marketplace browsing](#module-07)
8. [Shared bidding, buyer requirements, inventory and transaction history](#module-08)
9. [AI vegetable recognition (Phase 8)](#module-09)
10. [Context-aware Ask AI assistant (Phase 9)](#module-10)
11. [Digital wallet and automated settlement (Phase 10)](#module-11)
12. [Automated invoices and transaction reports (Phase 11)](#module-12)

## Complete working-flow design

The diagram shows the target workflow after all modules are implemented. The current archive supports the marketplace branch without wallet settlement or invoices.

```mermaid
flowchart TD
    A[Open AI Agriculture] --> B[Select Kannada English or Hindi]
    B --> C{Choose portal}
    C --> F[Farmer registration or login]
    C --> U[Buyer registration or login]
    F --> FD[Farmer dashboard]
    U --> UD[Buyer dashboard]
    FD --> S{Select vegetable}
    S --> M[Manual selection]
    S --> V[Camera capture]
    V --> X{Local classifier available and confident}
    X -->|Yes| Y[Confirm vegetable]
    X -->|No| M
    M --> P[Market price analysis]
    Y --> P
    P --> L[Publish listing with quantity grade price and location]
    L --> BR[Shared marketplace]
    UD --> BR
    UD --> R[Publish buyer requirement]
    R --> FR[Farmer views and responds]
    FR --> BR
    BR --> D[Buyer opens listing and compares prices]
    D --> BID[Enter bid quantity and offer price]
    BID --> W{Sufficient demo wallet funds}
    W -->|No| T[Add demo money]
    T --> BID
    W -->|Yes| H[Create pending bid and reserve funds]
    H --> DEC{Farmer decision}
    DEC -->|Reject or invalidate| REL[Release reservation and notify buyer]
    DEC -->|Accept| CHECK{Stock price and reservation valid}
    CHECK -->|No| ERR[Reject operation or invalidate and release]
    CHECK -->|Yes| SET[Coordinated settlement buyer debit farmer credit stock update]
    SET --> TX[One shared transaction]
    TX --> INV[One persistent demo invoice]
    INV --> REP[Both portals view invoices and export reports]
    FD -. Ask AI .-> AI[Shared contextual assistant]
    UD -. Ask AI .-> AI
    P -. Ask AI .-> AI
    REP -. Ask AI .-> AI
    AI --> CT[Authorize and retrieve minimal page context]
    CT --> LOCAL{Local answer sufficient}
    LOCAL -->|Yes| AN[Localized answer]
    LOCAL -->|No and consented| GEM[Gemini contextual explanation]
    GEM --> AN
    AN --> VO[Optional Sarvam Kannada or browser speech]
```

## System architecture

```mermaid
flowchart LR
    F[Farmer UI] --> API[Express REST API]
    B[Buyer UI] --> API
    F --> CV[Local MediaPipe and TFLite]
    API --> AUTH[Role sessions and authorization]
    AUTH --> SVC[Marketplace Agriculture Wallet Documents]
    SVC --> STORE[Coordinated JSON storage and recovery]
    AUTH --> AI[Read-only AI context and local answers]
    AI --> SVC
    AI -->|Opt-in complex questions| G[Gemini API]
    AI -->|Kannada audio| SA[Sarvam AI]
```

<a id="module-01"></a>

## Module 01 — Application foundation, UI and navigation

**Status:** Implemented source.

**Problem:** Fragmented screens and inconsistent navigation make an agricultural application difficult to use.

**Solution:** One responsive, blue-and-white application with language selection, role selection, common components and a single Express server.

**Technologies:** HTML5, CSS3, vanilla JavaScript ES modules, DOM, CSS Grid/Flexbox, Fetch, Node.js, Express, npm, SVG.

**Working flow:** Choose language → choose Farmer or Buyer → restore matching session or open registration/login.

### Existing source and data files (archive)

- `backend/app.js`
- `backend/shared/services/app-services.js`
- `package-lock.json`
- `package.json`
- `public/common/pages/portal-selection.html`
- `public/design-system/assets/icons/languages.svg`
- `public/design-system/assets/icons/symbols.svg`
- `public/design-system/assets/images/buyer.svg`
- `public/design-system/assets/images/farmer.svg`
- `public/design-system/assets/images/farmland.svg`
- `public/design-system/assets/images/field-edge.svg`
- `public/design-system/assets/images/waves.svg`
- `public/design-system/assets/logo/leaf.svg`
- `public/design-system/css/animations.css`
- `public/design-system/css/base.css`
- `public/design-system/css/components.css`
- `public/design-system/css/design-system.css`
- `public/design-system/css/forms.css`
- `public/design-system/css/layouts.css`
- `public/design-system/css/responsive.css`
- `public/design-system/css/tokens.css`
- `public/design-system/css/typography.css`
- `public/design-system/js/components.js`
- `public/design-system/js/navigation.js`
- `public/design-system/js/ui.js`
- `public/index.html`
- `server.js`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/health` | In archive |

<a id="module-02"></a>

## Module 02 — Multilingual interface and automatic voice guidance

**Status:** Implemented source; live audio requires verification.

**Problem:** Language and literacy barriers make complex forms difficult to understand.

**Solution:** Translate interface labels into Kannada, English and Hindi; play approved page/field guidance through a shared assistant.

**Technologies:** JSON localization, Sarvam TTS (bulbul:v3, shubh, kn-IN, pace 0.85, WAV), Web Speech synthesis, Blob/Object URL, localStorage, audio cache.

**Working flow:** Page context → approved instruction key → translated text → Kannada Sarvam or English/Hindi browser speech → replay/mute/speed controls.

### Existing source and data files (archive)

- `backend/ai/voice/voice.controller.js`
- `backend/ai/voice/voice.routes.js`
- `backend/ai/voice/voice.service.js`
- `public/ai-assistant/assistant.js`
- `public/ai-assistant/config/assistant-config.js`
- `public/ai-assistant/css/assistant.css`
- `public/ai-assistant/voice/assistant-ui.js`
- `public/ai-assistant/voice/audio-manager.js`
- `public/ai-assistant/voice/context-manager.js`
- `public/ai-assistant/voice/guidance-engine.js`
- `public/ai-assistant/voice/language-manager.js`
- `public/ai-assistant/voice/sarvam-provider.js`
- `public/ai-assistant/voice/voice-engine.js`
- `public/locales/buyer/en.json`
- `public/locales/buyer/hi.json`
- `public/locales/buyer/kn.json`
- `public/locales/common/en.json`
- `public/locales/common/hi.json`
- `public/locales/common/kn.json`
- `public/locales/farmer/en.json`
- `public/locales/farmer/hi.json`
- `public/locales/farmer/kn.json`

- `data/audio-cache/` — generated static audio cache (individual cache files omitted).

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| POST | `/api/voice/synthesize` | In archive |

<a id="module-03"></a>

## Module 03 — Farmer registration and authentication

**Status:** Implemented demonstration, not genuine identity verification.

**Problem:** Farmers need a simple registration and returning-user login experience.

**Solution:** Four fictional identities; demo Aadhaar validation followed by either face-presence detection or simulated OTP, then profile details and persistent session. Returning farmers use demo Aadhaar login in the inspected source.

**Technologies:** MediaPipe Face Detector, BlazeFace, MediaDevices/getUserMedia, WebAssembly, Express, JSON, crypto, HttpOnly cookies.

**Working flow:** Validate demo identity → choose camera or OTP → complete challenge → register profile → create farmer session.

### Existing source and data files (archive)

- `backend/ai/verification/demo-verification.service.js`
- `backend/farmer/controllers/auth.controller.js`
- `backend/farmer/middleware/farmer-auth.middleware.js`
- `backend/farmer/routes/auth.routes.js`
- `backend/farmer/services/farmer-auth.service.js`
- `backend/farmer/services/farmer-storage.service.js`
- `backend/shared/services/session.service.js`
- `data/farmer/farmers.json`
- `data/private/demo-identities.json`
- `data/private/sessions.json`
- `public/ai-assistant/face-detection/camera.js`
- `public/ai-assistant/face-detection/detector.js`
- `public/farmer/css/authentication.css`
- `public/farmer/index.html`
- `public/farmer/js/auth-api.js`
- `public/farmer/js/authentication.js`
- `public/farmer/js/face-verification.js`
- `public/farmer/js/otp-verification.js`
- `public/farmer/js/registration.js`
- `public/farmer/pages/aadhaar-verification.html`
- `public/farmer/pages/face-verification.html`
- `public/farmer/pages/login.html`
- `public/farmer/pages/otp-verification.html`
- `public/farmer/pages/register.html`
- `public/farmer/pages/registration-details.html`
- `public/farmer/pages/registration-success.html`
- `public/models/blaze_face_short_range.tflite`
- `tests/farmer/stage5.test.js`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| POST | `/api/farmer/auth/aadhaar/validate` | In archive |
| POST | `/api/farmer/auth/face/verify` | In archive |
| POST | `/api/farmer/auth/otp/send` | In archive |
| POST | `/api/farmer/auth/otp/verify` | In archive |
| POST | `/api/farmer/auth/register` | In archive |
| POST | `/api/farmer/auth/login` | In archive |
| GET | `/api/farmer/auth/me` | In archive |
| POST | `/api/farmer/auth/logout` | In archive |

**Limitations:** Camera checks detect face presence, not identity matching or genuine biometric authentication. Reference photos remain private (`data/private/face-dataset/`). No UIDAI or real SMS service.

<a id="module-04"></a>

## Module 04 — Buyer registration and authentication

**Status:** Implemented source.

**Problem:** Buyers need distinct accounts without accessing another participant’s records.

**Solution:** Four separate fictional buyer identities, linked mobile and simulated OTP, persistent buyer sessions independent of farmer sessions.

**Technologies:** Express, Node crypto, JSON, HttpOnly cookies, simulated OTP.

**Working flow:** Name → fictional Aadhaar → linked mobile → demo OTP → location → registration → buyer session. Returning buyer: registered mobile + simulated OTP.

### Existing source and data files (archive)

- `backend/buyer/controllers/auth.controller.js`
- `backend/buyer/middleware/buyer-auth.middleware.js`
- `backend/buyer/routes/auth.routes.js`
- `backend/buyer/services/buyer-auth.service.js`
- `backend/buyer/services/buyer-storage.service.js`
- `data/buyer/buyer-accounts.json`
- `data/private/buyer-demo-identities.json`
- `data/private/buyer-sessions.json`
- `public/buyer/css/buyer-auth.css`
- `public/buyer/index.html`
- `public/buyer/js/auth-api.js`
- `public/buyer/js/authentication.js`
- `public/buyer/pages/aadhaar-verification.html`
- `public/buyer/pages/login.html`
- `public/buyer/pages/mobile-verification.html`
- `public/buyer/pages/otp-verification.html`
- `public/buyer/pages/register.html`
- `public/buyer/pages/registration-details.html`
- `public/buyer/pages/registration-success.html`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| POST | `/api/buyer/auth/aadhaar/validate` | In archive |
| POST | `/api/buyer/auth/otp/send` | In archive |
| POST | `/api/buyer/auth/otp/verify` | In archive |
| POST | `/api/buyer/auth/register` | In archive |
| POST | `/api/buyer/auth/login/otp/send` | In archive |
| POST | `/api/buyer/auth/login` | In archive |
| GET | `/api/buyer/auth/me` | In archive |
| POST | `/api/buyer/auth/logout` | In archive |

**Identity isolation:** Registered demo buyer IDs BUY004–BUY007 are separate from seeded BUY001–BUY003 marketplace participants. Mobile validation is part of the implemented OTP send flow, not a separate `/mobile/validate` route.

<a id="module-05"></a>

## Module 05 — Farmer dashboard, vegetable selling and listings

**Status:** Implemented source; automatic classification separate in module 9.

**Problem:** Farmers lack a direct way to advertise stock, quality and desired prices.

**Solution:** Dashboard, manual vegetable selection or camera capture, market reference, listing publication, editing and closing, profile and stock display.

**Technologies:** HTML/CSS/JS, Fetch, Camera API, Canvas, Express, JSON, shared marketplace.

**Working flow:** Select vegetable → confirm → market analysis → enter kg, grade, min/max INR/kg and location → publish → buyer sees active listing.

### Existing source and data files (archive)

- `data/marketplace/listings.json`
- `public/farmer/assets/vegetables/cabbage.svg`
- `public/farmer/assets/vegetables/carrot.svg`
- `public/farmer/assets/vegetables/garlic.svg`
- `public/farmer/assets/vegetables/green-chilli.svg`
- `public/farmer/assets/vegetables/onion.svg`
- `public/farmer/assets/vegetables/potato.svg`
- `public/farmer/assets/vegetables/tomato.svg`
- `public/farmer/css/farmer-portal.css`
- `public/farmer/js/create-listing.js`
- `public/farmer/js/dashboard.js`
- `public/farmer/js/farmer-api.js`
- `public/farmer/js/my-listings.js`
- `public/farmer/js/portal-shell.js`
- `public/farmer/js/profile.js`
- `public/farmer/js/scan-vegetable.js`
- `public/farmer/js/sell-vegetables.js`
- `public/farmer/pages/create-listing.html`
- `public/farmer/pages/dashboard.html`
- `public/farmer/pages/my-listings.html`
- `public/farmer/pages/profile.html`
- `public/farmer/pages/scan-vegetable.html`
- `public/farmer/pages/sell-vegetables.html`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/farmer/dashboard` | In archive |
| GET | `/api/farmer/profile` | In archive |
| PATCH | `/api/farmer/profile` | In archive |
| GET | `/api/farmer/listings` | In archive |
| POST | `/api/farmer/listings` | In archive |
| PATCH | `/api/farmer/listings/:listingId` | In archive |
| POST | `/api/farmer/listings/:listingId/close` | In archive |

<a id="module-06"></a>

## Module 06 — Agricultural data and market-price intelligence

**Status:** Implemented source; no live market feed.

**Problem:** Farmers and buyers lack convenient price comparisons and may confuse expected prices with historical market prices.

**Solution:** Shared synthetic historical dataset, daily/weekly/monthly comparisons, weighted moving average and linear trend estimates; disclose source/date and stale data.

**Technologies:** Native JavaScript statistics, SVG charts, JSON, AgricultureService, REST.

**Working flow:** Select vegetable → load dated records → calculate average, min/max and changes → plot historical and forecast series → informed decision.

### Existing source and data files (archive)

- `backend/agriculture/routes/agriculture.routes.js`
- `backend/agriculture/services/agriculture.service.js`
- `data/agriculture/market-prices.json`
- `data/agriculture/vegetables.json`
- `data/agriculture/weather.json`
- `public/buyer/js/market-analysis.js`
- `public/buyer/pages/market-analysis.html`
- `public/farmer/js/market-prices.js`
- `public/farmer/pages/market-prices.html`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/agriculture/vegetables` | In archive |
| GET | `/api/agriculture/weather` | In archive |
| GET | `/api/agriculture/market-prices` | In archive |
| GET | `/api/agriculture/market-prices/:vegetableId` | In archive |

**Data:** Tomato, Onion, Potato, Green Chilli, Cabbage, Carrot and Garlic. 245 synthetic observations (35 per vegetable). Display actual recorded dates, source, market, location and INR/kg; forecasts are estimates anchored to historical data.

<a id="module-07"></a>

## Module 07 — Buyer dashboard and marketplace browsing

**Status:** Implemented source.

**Problem:** Buyers need to discover and compare available vegetables directly from farmers.

**Solution:** Search/filter/sort active listings; show grade, location, available quantity and farmer price range; display details and route to bidding.

**Technologies:** Vanilla JS, responsive UI, Fetch, Express, shared MarketplaceService.

**Working flow:** Browse → filter → choose actual listing → compare market data → open bid form.

### Existing source and data files (archive)

- `data/buyer/buyers.json`
- `public/buyer/css/buyer-portal.css`
- `public/buyer/js/browse-vegetables.js`
- `public/buyer/js/buyer-api.js`
- `public/buyer/js/dashboard.js`
- `public/buyer/js/portal-shell.js`
- `public/buyer/js/profile.js`
- `public/buyer/js/vegetable-details.js`
- `public/buyer/pages/browse-vegetables.html`
- `public/buyer/pages/dashboard.html`
- `public/buyer/pages/profile.html`
- `public/buyer/pages/vegetable-details.html`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/buyer/dashboard` | In archive |
| GET | `/api/buyer/listings` | In archive |
| GET | `/api/buyer/listings/:listingId` | In archive |
| GET | `/api/buyer/profile` | In archive |
| PATCH | `/api/buyer/profile` | In archive |

<a id="module-08"></a>

## Module 08 — Shared bidding, buyer requirements, inventory and transaction history

**Status:** Implemented core; wallet-backed changes planned in module 11.

**Problem:** Disconnected buyers and sellers create inconsistent orders, stock and demand records.

**Solution:** One shared marketplace: validated bid, explicit farmer decision, stock reduction and one transaction on acceptance, buyer demand and farmer responses, role-aware notifications.

**Technologies:** Express REST, shared MarketplaceService, JsonStore, CoordinatedStoreGroup, recovery journal, clientRequestId, visibility-aware polling.

**Working flow:** Buyer submits quantity/price → pending bid → farmer accepts/rejects → update stock and one transaction only if accepted. Requirement → farmer response → buyer may submit normal bid.

### Existing source and data files (archive)

- `backend/buyer/controllers/buyer-portal.controller.js`
- `backend/buyer/routes/buyer.routes.js`
- `backend/farmer/controllers/farmer-portal.controller.js`
- `backend/farmer/routes/farmer.routes.js`
- `backend/marketplace/services/marketplace.service.js`
- `backend/shared/services/json-store.service.js`
- `data/marketplace/bids.json`
- `data/marketplace/listings.json`
- `data/marketplace/notifications.json`
- `data/marketplace/purchase-requests.json`
- `data/marketplace/requirement-responses.json`
- `data/marketplace/transactions.json`
- `public/buyer/js/create-requirement.js`
- `public/buyer/js/my-bids.js`
- `public/buyer/js/my-requirements.js`
- `public/buyer/js/notifications.js`
- `public/buyer/js/place-bid.js`
- `public/buyer/js/purchase-history.js`
- `public/buyer/pages/create-requirement.html`
- `public/buyer/pages/my-bids.html`
- `public/buyer/pages/my-requirements.html`
- `public/buyer/pages/notifications.html`
- `public/buyer/pages/place-bid.html`
- `public/buyer/pages/purchase-history.html`
- `public/farmer/js/buyer-requirements.js`
- `public/farmer/js/notifications.js`
- `public/farmer/js/received-bids.js`
- `public/farmer/js/transactions.js`
- `public/farmer/pages/buyer-requirements.html`
- `public/farmer/pages/notifications.html`
- `public/farmer/pages/received-bids.html`
- `public/farmer/pages/transactions.html`
- `tests/buyer/portal.test.js`
- `tests/farmer/portal.test.js`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/farmer/bids` | In archive |
| POST | `/api/farmer/bids/:bidId/accept` | In archive |
| POST | `/api/farmer/bids/:bidId/reject` | In archive |
| GET | `/api/farmer/buyer-requirements` | In archive |
| POST | `/api/farmer/buyer-requirements/:requirementId/respond` | In archive |
| GET | `/api/farmer/transactions` | In archive |
| GET | `/api/farmer/notifications` | In archive |
| PATCH | `/api/farmer/notifications/:notificationId/read` | In archive |
| POST | `/api/farmer/notifications/read-all` | In archive |
| GET | `/api/buyer/bids` | In archive |
| POST | `/api/buyer/bids` | In archive |
| GET | `/api/buyer/transactions` | In archive |
| GET | `/api/buyer/requirements` | In archive |
| POST | `/api/buyer/requirements` | In archive |
| GET | `/api/buyer/requirements/:requirementId` | In archive |
| PATCH | `/api/buyer/requirements/:requirementId` | In archive |
| POST | `/api/buyer/requirements/:requirementId/close` | In archive |
| GET | `/api/buyer/requirements/:requirementId/responses` | In archive |
| GET | `/api/buyer/notifications` | In archive |
| PATCH | `/api/buyer/notifications/:notificationId/read` | In archive |
| POST | `/api/buyer/notifications/read-all` | In archive |

<a id="module-09"></a>

## Module 09 — AI vegetable recognition (Phase 8)

**Status:** Pending model and integration; existing camera and status endpoint available.

**Problem:** Manual selection can be inconvenient for farmers who prefer camera interaction.

**Solution:** Local MediaPipe Image Classifier with a genuine compatible TFLite model; seven vegetables plus Other/Unknown, confidence threshold, explicit confirmation and manual fallback.

**Technologies:** MediaPipe Tasks Vision ImageClassifier, TensorFlow Lite, Python, TensorFlow/Keras, transfer learning, MobileNetV2 or EfficientNet-Lite0 candidate, Google Colab, WASM.

**Working flow:** Capture locally → classify → unknown/low confidence? retry/manual selection : confirm result → existing market analysis. No image upload.

### Existing source and data files (archive)

- `backend/ai/vegetable-recognition/vegetable-recognition.service.js`
- `public/farmer/js/scan-vegetable.js`
- `public/farmer/pages/scan-vegetable.html`

- `public/vendor/mediapipe/` — bundled runtime and WASM assets (not expanded).

### Approved target files (proposed names; verify current workspace)

- `public/farmer/js/vegetable-classifier.js`
- `public/models/vegetable_classifier.tflite`
- `public/models/vegetable-classifier-manifest.json`
- `training/vegetable-classifier/README.md`
- `training/vegetable-classifier/dataset/`
- `training/vegetable-classifier/dataset-manifest.json`
- `training/vegetable-classifier/prepare-dataset.py`
- `training/vegetable-classifier/training-notebook.ipynb`
- `training/vegetable-classifier/evaluation/`
- `training/vegetable-classifier/exports/`
- `tests/ai/recognition.test.js`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/agriculture/recognition-status` | In archive |

**Model preparation:** Source licensed images (suggested 100–200 per class); split by capture/source into train/validation/test (70/15/15 suggested); augment training only; evaluate per-class metrics and unknown handling; export compatible TFLite with metadata and label map. No invented accuracy, no dummy model.

<a id="module-10"></a>

## Module 10 — Context-aware Ask AI assistant (Phase 9)

**Status:** Approved extension; conversational integration not in archive.

**Problem:** Static guidance cannot answer follow-up questions about a particular page, listing or bid.

**Solution:** One Ask AI button per page; authorized page context; local-first deterministic answers; Gemini for complex questions; Kannada STT/TTS and browser English/Hindi speech. Read-only.

**Technologies:** Gemini REST API, Sarvam Saaras STT and existing TTS, MediaRecorder, SpeechRecognition, Web Speech, Fetch, AbortController, role authorization.

**Working flow:** Tap Ask AI → voice/text question → verify role and selected record → local answer or consented Gemini → localized answer → optional speech.

### Existing source and data files (archive)

- `backend/ai/voice/voice.controller.js`
- `backend/ai/voice/voice.routes.js`
- `backend/ai/voice/voice.service.js`
- `public/ai-assistant/assistant.js`
- `public/ai-assistant/voice/assistant-ui.js`
- `public/ai-assistant/voice/audio-manager.js`
- `public/ai-assistant/voice/context-manager.js`
- `public/ai-assistant/voice/guidance-engine.js`
- `public/ai-assistant/voice/language-manager.js`
- `public/ai-assistant/voice/sarvam-provider.js`
- `public/ai-assistant/voice/voice-engine.js`
- `public/locales/buyer/en.json`
- `public/locales/buyer/hi.json`
- `public/locales/buyer/kn.json`
- `public/locales/common/en.json`
- `public/locales/common/hi.json`
- `public/locales/common/kn.json`
- `public/locales/farmer/en.json`
- `public/locales/farmer/hi.json`
- `public/locales/farmer/kn.json`

### Approved target files (proposed names; verify current workspace)

- `backend/ai/providers/gemini.service.js`
- `backend/ai/conversation/conversation.routes.js`
- `backend/ai/conversation/conversation.controller.js`
- `backend/ai/conversation/conversation.service.js`
- `backend/ai/conversation/context.service.js`
- `backend/ai/conversation/local-answer.service.js`
- `backend/ai/conversation/response-validator.js`
- `backend/ai/speech-to-text/transcription.service.js`
- `backend/ai/speech-to-text/transcription.routes.js`
- `backend/ai/voice/dynamic-speech.service.js`
- `public/ai-assistant/conversation/chat-ui.js`
- `public/ai-assistant/conversation/chat-api.js`
- `public/ai-assistant/conversation/page-context.js`
- `public/ai-assistant/conversation/conversation-manager.js`
- `public/ai-assistant/speech-input/microphone.js`
- `public/ai-assistant/speech-input/speech-recognition.js`
- `public/ai-assistant/css/conversation.css`
- `tests/ai/conversation.test.js`
- `tests/ai/context.test.js`
- `tests/ai/speech.test.js`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/ai/status` | Proposed |
| POST | `/api/ai/chat` | Proposed |
| POST | `/api/ai/transcribe` | Proposed |
| POST | `/api/ai/speak-response` | Proposed |

**Privacy:** Never send raw databases, OTPs, Aadhaar, phone numbers, session data or photos. External processing requires opt-in. Keep static TTS allowlist; dynamic Kannada speech uses authorized short-lived response IDs. Bounded audio upload must not relax existing 16 KB JSON limit globally. No automatic marketplace mutations.

<a id="module-11"></a>

## Module 11 — Digital wallet and automated settlement (Phase 10)

**Status:** Approved extension; not in archive.

**Problem:** A bid acceptance alone does not demonstrate reliable payment or prevent spending the same funds twice.

**Solution:** Separate zero-balance demo wallets, buyer recharge, farmer withdrawal, reserve funds at bid creation, settle on acceptance, release on rejection/invalidation, append-only ledger and reconciliation.

**Technologies:** Node.js, Express, integer paise, fixed-point rounding, idempotency, coordinated JSON storage, recovery journal.

**Working flow:** Recharge → validate available funds → reserve → accept: debit buyer/credit farmer and update inventory atomically; reject: release only. No real funds.

### Existing source and data files (archive)

- `backend/marketplace/services/marketplace.service.js`
- `backend/shared/services/json-store.service.js`

### Approved target files (proposed names; verify current workspace)

- `backend/wallet/routes/wallet.routes.js`
- `backend/wallet/controllers/wallet.controller.js`
- `backend/wallet/services/wallet.service.js`
- `backend/wallet/services/ledger.service.js`
- `backend/wallet/services/settlement.service.js`
- `backend/wallet/services/receipt.service.js`
- `public/farmer/pages/wallet.html`
- `public/buyer/pages/wallet.html`
- `public/common/wallet/wallet.js`
- `public/common/wallet/wallet-api.js`
- `public/common/wallet/wallet.css`
- `public/common/wallet/receipt.js`
- `data/wallet/wallets.json`
- `data/wallet/wallet-ledger.json`
- `data/wallet/wallet-reservations.json`
- `data/wallet/wallet-withdrawals.json`
- `tests/wallet/`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/farmer/wallet` | Proposed |
| GET | `/api/buyer/wallet` | Proposed |
| GET | `/api/farmer/wallet/history` | Proposed |
| GET | `/api/buyer/wallet/history` | Proposed |
| POST | `/api/buyer/wallet/recharge` | Proposed |
| POST | `/api/farmer/wallet/withdraw` | Proposed |
| GET | `/api/buyer/wallet/reservations` | Proposed |
| GET | `/api/farmer/wallet/receipts/:receiptId` | Proposed |
| GET | `/api/buyer/wallet/receipts/:receiptId` | Proposed |

**Invariants:** available = total − reserved; reserve does not debit total; acceptance settles exactly once; rejection releases without crediting farmer or changing stock. Legacy transactions must not be back-credited. Release funds on permanently invalidated bids. No actual bank transfer or real gateway.

<a id="module-12"></a>

## Module 12 — Automated invoices and transaction reports (Phase 11)

**Status:** Approved extension; not in archive.

**Problem:** Manual records are time-consuming and can disagree with payments or stock.

**Solution:** Automatically persist one immutable invoice per settled transaction; both parties access same invoice. Generate sales/purchase/wallet reports with filters, charts, PDF and CSV downloads.

**Technologies:** PDFKit (or existing compatible library), native JavaScript CSV, SVG/Canvas, Intl, browser print, integer paise, Asia/Kolkata report boundaries.

**Working flow:** Committed wallet settlement → idempotent invoice creation → notification → view/download/print. Report filters → authorized snapshot → aggregate → PDF/CSV.

### Approved target files (proposed names; verify current workspace)

- `backend/documents/routes/document.routes.js`
- `backend/documents/controllers/document.controller.js`
- `backend/documents/services/invoice.service.js`
- `backend/documents/services/report.service.js`
- `backend/documents/services/pdf.service.js`
- `backend/documents/services/csv.service.js`
- `public/farmer/pages/invoices.html`
- `public/farmer/pages/invoice-details.html`
- `public/farmer/pages/reports.html`
- `public/buyer/pages/invoices.html`
- `public/buyer/pages/invoice-details.html`
- `public/buyer/pages/reports.html`
- `public/common/documents/invoice.js`
- `public/common/documents/reports.js`
- `public/common/documents/documents-api.js`
- `public/common/documents/documents.css`
- `data/documents/invoices.json`
- `tests/documents/`

### REST API contract

| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/farmer/invoices` | Proposed |
| GET | `/api/farmer/invoices/:invoiceId` | Proposed |
| GET | `/api/farmer/invoices/:invoiceId/pdf` | Proposed |
| GET | `/api/farmer/reports` | Proposed |
| GET | `/api/farmer/reports/export` | Proposed |
| GET | `/api/buyer/invoices` | Proposed |
| GET | `/api/buyer/invoices/:invoiceId` | Proposed |
| GET | `/api/buyer/invoices/:invoiceId/pdf` | Proposed |
| GET | `/api/buyer/reports` | Proposed |
| GET | `/api/buyer/reports/export` | Proposed |

**Reporting:** Today, last seven days, current month/year, all time and custom dates; vegetable and activity filters; opening/closing wallet balances from ledger; gross sales are not profit. Protect CSV from formula injection. Verify Kannada/Hindi PDF shaping; localized HTML printing is fallback. Demo documents are not tax invoices.

## Technology inventory and external resources

| Technology | Classification | Purpose / status |
|---|---|---|
| HTML5 / CSS3 / JavaScript | Web standards and language | Existing frontend |
| Node.js / Express | Runtime / backend framework | Existing REST server |
| Local JSON | File-based storage | Existing data; planned wallet/documents |
| MediaPipe Tasks Vision | Computer vision framework | Existing face detection; planned classifier |
| BlazeFace | Trained face detector | Existing model, not identity recognition |
| TensorFlow Lite | Model format/runtime ecosystem | Planned custom vegetable model |
| TensorFlow / Keras / Python | ML training tools | Planned separate training environment |
| Google Colab | Training platform | Planned, free compute subject to availability |
| Gemini API | External AI API | Planned conversational provider; configurable Flash/Flash-Lite |
| Sarvam AI | External speech API | Existing static Kannada TTS; planned STT and dynamic TTS |
| PDFKit | PDF library | Selected for Phase 11 unless compatible library exists |
| Git / GitHub | Version control / repository | Development workflow |
| Antigravity Free / VS Code / Copilot | Development tools | Coding and continuation |
| npm / PowerShell | Package management / terminal | Windows development |
| Node test runner / DevTools | Testing | Existing automated tests and manual checks |

### External APIs and keys

| Provider | Capability | Configuration |
|---|---|---|
| [Gemini](https://ai.google.dev/gemini-api/docs) | Contextual text answers (planned) | `GEMINI_API_KEY`, planned `GEMINI_MODEL` |
| [Sarvam](https://docs.sarvam.ai/) | Kannada TTS (existing), Kannada STT (planned) | `SARVAM_API_KEY` |

No Gemini Vision, UIDAI, real SMS, payment gateway, live market/weather or Maps API is selected. MediaPipe is a local framework, not an external inference API. Free provider quotas and exact model/SDK availability must be checked during implementation.

### Browser APIs

Fetch, DOM/events, MediaDevices/getUserMedia, Canvas, SVG, WebAssembly, localStorage (non-sensitive preferences only), Blob and Object URL, Web Speech synthesis, browser SpeechRecognition (planned; may use remote processing), MediaRecorder (planned), AbortController, Page Visibility, Intl and browser printing. Local recognition can operate without internet once local runtime and model are available; cloud conversational and Kannada speech features cannot be assumed offline.

### Declared npm dependencies in inspected package.json

| Package | Declared version | Scope |
|---|---|---|
| `@mediapipe/tasks-vision` | `^1.2.3` | Runtime |
| `cors` | `^2.8.6` | Runtime |
| `dotenv` | `^18.0.10` | Runtime |
| `express` | `^5.3.0` | Runtime |
| `express-rate-limit` | `^8.7.5` | Runtime |
| `helmet` | `^8.3.0` | Runtime |
| `sarvamai` | `^1.1.23` | Runtime |
| `eslint` | `^10.16.0` | Development |
| `nodemon` | `^3.1.14` | Development |
| `prettier` | `^3.10.1` | Development |

`pdfkit` is planned, not present in this manifest. Native modules include `node:fs`, `node:fs/promises`, `node:path`, `node:url`, `node:crypto`, `node:test`, `node:assert` and native `fetch` as applicable.

## Storage and project layout

```text
AI AGRI HACK 2/                  # root containing package.json
├── server.js
├── package.json / package-lock.json
├── backend/                    # API routes, controllers, services
│   ├── agriculture/  ai/  farmer/  buyer/  marketplace/  shared/
│   ├── wallet/                 # planned
│   └── documents/              # planned
├── public/                     # only publicly served directory
│   ├── index.html
│   ├── common/  farmer/  buyer/  design-system/  ai-assistant/
│   ├── locales/                # common, farmer, buyer × en, kn, hi
│   ├── models/  vendor/
│   └── common/wallet/ and common/documents/  # planned
├── data/                       # private application data
│   ├── private/  farmer/  buyer/  agriculture/  marketplace/
│   ├── audio-cache/
│   ├── wallet/                 # planned
│   └── documents/              # planned
├── training/                   # planned classifier training assets
├── tests/
├── docs/
├── design-references/
├── .github/
├── AGENTS.md
├── .env.example
└── README.md                    # this document
```

The archive has an extra outer directory; open the inner directory containing `package.json`. File lists above use that root. Shared files may appear in several modules. Individual dependency files, private photos, generated audio and secrets are intentionally excluded.

| Dataset | Purpose |
|---|---|
| `data/private/demo-identities.json`, `buyer-demo-identities.json` | Fictional identity fixtures |
| `data/private/sessions.json`, `buyer-sessions.json` | Separate persistent role sessions |
| `data/farmer/farmers.json`, `data/buyer/buyer-accounts.json` | Registered accounts |
| `data/buyer/buyers.json` | Seeded marketplace participants |
| `data/agriculture/vegetables.json`, `market-prices.json`, `weather.json` | Catalog and synthetic information |
| `data/marketplace/listings.json`, `bids.json` | Listings and offers |
| `data/marketplace/purchase-requests.json`, `requirement-responses.json` | Buyer demand and farmer responses |
| `data/marketplace/transactions.json`, `notifications.json` | Shared history and alerts |
| `data/wallet/` | Planned wallets, ledger, reservations and withdrawals |
| `data/documents/invoices.json` | Planned persistent invoice snapshots |

## Installation and running locally

Use a compatible Node.js installation and npm. Windows PowerShell uses `npm.cmd` to avoid npm.ps1 execution-policy issues. Open the existing project root in Antigravity or VS Code. Do not overwrite existing data or `.env`.

```powershell
node --version
npm.cmd --version
# Only for a fresh checkout with missing dependencies:
npm.cmd ci
# Copy template only if .env does not already exist:
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd start
```

Minimal configuration (placeholders only):

```dotenv
PORT=3000
NODE_ENV=development
DEMO_MODE=true
SARVAM_API_KEY=
GEMINI_API_KEY=
```

The server defaults to loopback `127.0.0.1`. Keep simulated authentication and wallets local. The existing static voice provider requires a configured Sarvam key or cached audio; the remaining cloud features require separate verification and opt-in. Planned configuration includes `GEMINI_MODEL`, `AI_CLOUD_ENABLED=false`, `AI_LOCAL_ANSWERS_ENABLED=true`, `WALLET_DEMO_ONLY=true` and `WALLET_CURRENCY=INR` after corresponding code exists.

| Entry | URL |
|---|---|
| Main | http://127.0.0.1:3000/ |
| Portal selection | http://127.0.0.1:3000/common/pages/portal-selection.html |
| Farmer | http://127.0.0.1:3000/farmer/ |
| Buyer | http://127.0.0.1:3000/buyer/ |
| Health | http://127.0.0.1:3000/api/health |
| Recognition status | http://127.0.0.1:3000/api/agriculture/recognition-status |

Development mode: `npm.cmd run dev`. Test: `npm.cmd test` (runs `node --test`).

## Security, verification and limitations (cross-cutting)

- Demo identities and any six-digit OTP accepted only within valid challenges; no real Aadhaar or SMS authentication. Role-separated sessions, token hashing, expiry and revocation; do not expose local demo server publicly.
- Helmet CSP, API rate limiting, backend validation and ownership checks; current global JSON limit is 16 KB. Use route-specific bounded audio uploads for future STT.
- Preserve coordinated JSON storage and recovery journal. Use a single backend process unless reliable multi-process locking is implemented. Future wallet operations must share the marketplace serialization boundary.
- Keep `.env`, private data, photos, account/session data, wallet records, invoice records, recovery files and generated audio out of shared archives and commits. The inspected archive contains a populated `.env`; replace exposed credentials privately if shared outside trusted channels.
- Forecasts are synthetic estimates, not real APMC quotes. No guaranteed accuracy, prices or actual payments. PDF localization and real device behavior require testing.

### Automated and manual testing

| Test file / suite | Scope |
|---|---|
| `tests/stage4.test.js` | Shared UI/voice/backend baseline |
| `tests/farmer/stage5.test.js` | Farmer authentication |
| `tests/farmer/portal.test.js` | Farmer marketplace |
| `tests/buyer/portal.test.js` | Buyer and cross-portal integration |
| `tests/ai/` | Planned model, context, speech and privacy tests |
| `tests/wallet/` | Planned reservation, settlement, concurrency, recovery and reconciliation |
| `tests/documents/` | Planned invoice uniqueness, authorization, report accuracy and exports |

Reported baseline: 27 passing tests in the archived handover. No new test execution for this README. Manually verify mobile/desktop layouts, camera permissions, voice playback, role sessions across restart, real model inference when available, API failure fallback and complete cross-portal workflow. Use isolated synthetic fixtures for automated tests, never real account data.

### End-to-end acceptance example (target)

| Step | Expected result |
|---|---|
| Buyer adds ₹10,000 demo money | Available ₹10,000; farmer starts at ₹0 |
| Farmer publishes 100 kg tomato at ₹35–70/kg | Active listing visible to buyer |
| Buyer offers 40 kg at ₹52/kg | ₹2,080 reserved; available ₹7,920; stock remains 100 kg |
| Farmer accepts | Buyer total ₹7,920; farmer ₹2,080; stock 60 kg; one transaction |
| Invoice created | One shared immutable invoice for ₹2,080 |
| Reports downloaded | Both participant reports include matching settlement; no real-money claims |
| Alternative: reject bid | Reservation released; no stock or total-balance change; no completed invoice |

## Development handover and references

Use the latest workspace handover as authority before continuing. The archive contains the following project documentation (file names only):

- `docs/AI-ASSISTANT-ARCHITECTURE.md`
- `docs/BUYER-PORTAL-IMPLEMENTATION.md`
- `docs/BUYER-PORTAL-MASTER-PROMPT.md`
- `docs/BUYER-PORTAL-REQUIREMENTS.md`
- `docs/BUYER-REGISTRATION-REQUIREMENTS.md`
- `docs/DEVELOPMENT-HANDOVER.md`
- `docs/DEVELOPMENT-ROADMAP.md`
- `docs/DEVELOPMENT-STATUS.md`
- `docs/FARMER-PORTAL-IMPLEMENTATION.md`
- `docs/FARMER-PORTAL-MASTER-PROMPT.md`
- `docs/FARMER-PORTAL-REQUIREMENTS.md`
- `docs/MARKETPLACE-DATA-SCHEMA.md`
- `docs/PROJECT-REQUIREMENTS.md`
- `docs/STAGE-5-REQUIREMENTS.md`
- `docs/UI-DESIGN-SYSTEM.md`

The approved target documentation includes AI Phase 8–9 model and assistant guides, Phase 10 wallet schema and implementation, and Phase 11 invoice/report requirements. Source basis: latest available `AI AGRI HACK 2(1).zip`; finalized Buyer Portal reference and requirements; `Pasted text(20261201-034045).txt` for Phase 8–9; latest Phase 10 and Phase 11 master prompts in the project conversation. Proposed names are not evidence that files exist.

**Next steps:** finish and validate the local classifier, contextual assistant, wallet and reporting extensions; optimize UI and performance; perform security and integration testing; prepare the hackathon demo and presentation. No production deployment is authorized by this README.
