# Development roadmap

Review the current AgriOrganic UI 2.0 guide, relevant historical mockup and requirements before each module. Verify the stage and update the status record before proceeding. The approved sequence is below.

| Stage | Deliverable | Evidence or state |
| --- | --- | --- |
| 0 | Framework selection | Approved stack supplied. Current package manifest and source conform. |
| 1 | Environment verification and installation | Existing Node, npm, Git and installed project dependencies were inspected. |
| 2 | Core initialization and modular architecture | Existing directories and vision assets inspected. Missing server and page entry files were established in Stage 4. |
| 3 | Requirements and UI design approval | User-supplied approval and four inspected reference PNGs recorded in repository documentation. |
| 4A | Language selection | Implemented. Verification and outstanding device checks are in the status record. |
| 4B | Common portal selection | Implemented, including separate Farmer and Buyer entry pages. |
| 4C | Centralized voice assistant and shared frontend design system | Implemented foundation. Device voice availability and recordings have separate verification limits. |
| 4D | Sarvam Kannada TTS integration | Implemented and verified server-side; browser/device playback remains a manual check. |
| 5 | Farmer authentication and demo verification | Implemented and tested (automated API/dataset/session/voice tests passing; physical camera & speaker checks pending manual browser verification). |
| 6 | Complete Farmer Dashboard & navigation | Implemented and automated-tested (`dashboard.html`, responsive sidebar, mobile bottom nav, live stats, demo weather & market preview). |
| 7 | Vegetable selection and camera workflow | Implemented with 7-veg catalog (`vegetables.json`), local SVGs, `getUserMedia()` rear/webcam scanner, and manual fallback. Automatic vegetable classifier pending model approval. |
| 8 | Market intelligence and price forecasting | Implemented and automated-tested (35-day dataset per vegetable, SVG charts in 4 modes, deterministic statistical forecast). |
| 9 | Vegetable listing and My Listings | Implemented and automated-tested (`create-listing.html`, `my-listings.html`, edit/close/bid revalidation). |
| 10F | Farmer-side received bids and offer management | Implemented and automated-tested (`received-bids.html`, atomic coordinated stock & transaction updates). |
| 11F | Buyer requirements and farmer responses | Implemented and automated-tested (`buyer-requirements.html`, matching rules, response persistence). |
| 12F | Transaction history and stock management | Implemented and automated-tested (`transactions.html`, completed sales vs rejected bid history). |
| 13F | Farmer profile, notifications and assistant | Implemented and automated-tested (`profile.html`, `notifications.html`, full `kn`/`en`/`hi` voice integration). |
| 14F | Complete Farmer Portal testing | Automated suite passing; manual physical camera, speaker, and responsive browser walkthrough pending. |
| B1–B7 (Buyer) | Complete Buyer Portal & Farmer–Buyer Integration | Implemented and automated-tested (`27` base tests): Buyer auth (`BUY004`–`BUY007`), Dashboard, Browse & Details, Market Analysis, Place Bid & My Bids, Purchase History, My Requirements & Farmer Responses, Profile, Notifications, `kn`/`en`/`hi` localization & voice, and unified `CoordinatedStoreGroup` storage coordination. |
| Phase 8 | Local AI Vegetable Recognition (`MediaPipe ImageClassifier`) | Partially implemented & automated-tested (`tests/ai/phase8.test.js`): dataset script, Colab training notebook, SHA-256 manifest validator, CSP `'wasm-unsafe-eval'`, lazy browser inference, and manual fallback ready; trained `.tflite` model pending owner dataset + Colab export. |
| Phase 9 | Context-Aware Multilingual AI Agriculture Assistant | Implemented & automated-tested (`tests/ai/phase9.test.js`): shared `Ask AI` drawer on all 40 pages, deterministic local answers (`kn`/`en`/`hi`), guarded Gemini `gemini-2.5-flash-lite` integration, role/ownership isolation, Kannada Sarvam STT/TTS, and `en`/`hi` Web Speech APIs. |
| Phase 10 (W1–W9) | Complete Farmer & Buyer Digital Wallet System | Implemented & automated-tested (`39/39` suite total including `tests/wallet/wallet.test.js`): shared integer-paise `WalletService`, unified 10-store `CoordinatedStoreGroup` + recovery journal, zero-balance initialization, My Wallet dashboard cards & pages, Buyer demo recharge, Farmer demo withdrawal, Place Bid reservation, automatic settlement on bid acceptance, rejection/invalidation release, legacy compatibility, downloadable HTML receipts, notifications, read-only Ask AI wallet guidance, and `kn`/`en`/`hi` support. |
| UI-1–UI-10 | AgriOrganic UI 2.0 | All 42 existing pages and the wallet receipt view. See [implementation](UI-REDESIGN-IMPLEMENTATION.md) and [verification](UI-REDESIGN-TESTING.md). |

Historical approvals come from the supplied project brief. The status document identifies exactly what was available, implemented and tested in this checkout.
