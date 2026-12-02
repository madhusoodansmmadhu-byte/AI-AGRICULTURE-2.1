# AI Agriculture requirements

AI Agriculture connects farmers selling vegetables with buyers who can compare produce and place bids. The application provides the same Kannada, English and Hindi interface and contextual voice guidance across both roles. Development proceeds by the stages in the roadmap.

## Approved entry flow

1. A new visitor starts on the language screen and chooses ಕನ್ನಡ, English or हिन्दी. The choice sets the page language and enables spoken guidance where the device permits it. The assistant stays silent until the visitor chooses or asks for speech.
2. Returning visitors reach the common portal picker with their saved language. Back and change-language controls can reopen the language page deliberately.
3. The common screen describes selling, market prices and bids for farmers, and browsing, prices, bids and purchases for buyers. Entering a portal opens its own entry page.
4. Each entry identifies the next authentication stage and offers a return route. These pages are public; authentication and protected dashboard routes belong to later stages.
5. All four pages use the shared design system, contextual assistant, localized controls and visible instructions. A missing voice keeps the translated instructions and navigation available.

## Approved future modules

| Module | Required behavior |
| --- | --- |
| Farmer authentication | Offer the approved demo Aadhaar and camera verification flow and the mobile-number/OTP option. Label simulated verification throughout. The reference shows method selection, demo identifier, mobile input, OTP, camera guidance and a basic registration profile. |
| Farmer dashboard | Provide access to selling, listings, received bids, market prices, buyer requirements, transactions, profile and shared voice guidance. |
| Vegetable identification | Support manual vegetable selection and camera-based AI scanning with a result to review, confirm or scan again. Keep recognition separate from identity verification. |
| Market intelligence | Show relevant market-price information, per-kilogram units, time period and source. Identify illustrative data and demo forecasts. |
| Listing publication | Let a farmer select a vegetable, enter available quantity and quality, set minimum and maximum selling prices, specify the relevant location and publish a listing. |
| Buyer authentication and dashboard | Provide registration and sign-in with the approved demo verification concepts, then access to marketplace, personal bids, purchase history and profile. |
| Marketplace and bidding | Browse/search/filter vegetable listings, inspect details and prices, choose a quantity, enter an offer and place a bid. Give buyer-visible bid status. |
| Farmer bid management | Review incoming buyer bids, quantities and offers, then accept or reject a bid. Communicate the outcome to the buyer. |
| Buyer requirements | Buyers can express demand and farmers can review requirements and applicable matches. |
| Transactions and inventory | Record transaction history for both roles and update remaining inventory consistently when a sale is finalized. |
| Multilingual voice | Introduce each page and guide input, verification, scans, validation, prices, listings, bids and transaction confirmation. Give users control over speaking, muting and replay. |

## Current module decisions

- Phase 8 selects `@mediapipe/tasks-vision` `ImageClassifier` (TFLite `.tflite` trained separately in Google Colab) for 8 classes (`tomato`, `onion`, `garlic`, `potato`, `carrot`, `green-chilli`, `cabbage`, `other`) with a `0.65` confidence threshold (`BlazeFace` stays strictly for Stage 5 face presence verification). Manual selection fallback remains active while `vegetable_classifier.tflite` is not installed.
- Phase 9 enables deterministic local data/guidance answers first, guarded Gemini (`gemini-2.5-flash-lite`) explanations behind session/ownership enforcement when `AI_CLOUD_ENABLED=true`, Sarvam STT/TTS (`kn` only), and browser Web Speech APIs (`en`/`hi` only).
- Complete Buyer Portal (B1–B7) has been authorized and implemented, connecting registered buyers (`BUY004`–`BUY007`) with farmers via the shared marketplace while preserving existing fictional buyer fixtures (`BUY001`–`BUY003`).
- Phase 10 adds simulated Digital Wallets (`backend/wallet/`, `data/wallet/`, `public/common/wallet/`, `/farmer/pages/wallet.html`, `/buyer/pages/wallet.html`) using integer paise accounting, zero opening balance, Buyer demo recharge, Farmer demo withdrawal, atomic bid fund reservation, automatic settlement on acceptance, rejection/invalidation release, downloadable demo receipts, notifications, localized `kn`/`en`/`hi` strings, and read-only Ask AI wallet guidance (`DEMO WALLET — NO REAL MONEY`).
- Live APMC data feeds, live weather APIs, and real payment gateways remain outside the current synthetic hackathon demonstration scope.

AgriOrganic UI 2.0 is the approved visual standard. Use the original UI mockups as historical workflow references. Names, identifiers, OTPs, example prices, availability and market outcomes in them illustrate interface content. Use clearly labelled synthetic fixtures in later prototype stages.
