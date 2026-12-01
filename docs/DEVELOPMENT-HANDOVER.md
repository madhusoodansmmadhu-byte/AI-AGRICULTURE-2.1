# Development handover record

## 1. Handover details

- **Current development assistant:** Antigravity
- **Starting point inspected:** Stages 1–14F (Farmer Portal) implemented; `public/buyer/index.html` was a Stage 4 placeholder; `tests/farmer/portal.test.js:422` failed when `data/audio-cache/` held cached Kannada audio.
- **Completed scope:** Preserved Stages 1–14F Farmer Portal, B1–B7 Buyer Portal, Phase 8 recognition pipeline & runtime, Phase 9 contextual assistant, and implemented **Phase 10 W1–W9 Digital Wallet System** for both portals.

## 2. Phase 10 Wallet Summary (W1–W9)

- **W1 Foundation (`backend/wallet/`):** Integer-paise `money.js` + `WalletService` storing `data/wallet/{wallets,wallet-ledger,wallet-reservations,wallet-withdrawals}.json` inside one unified 10-store `CoordinatedStoreGroup` + `.coord-recovery-journal.json` alongside `MarketplaceService`. Zero-balance idempotent initialization on registration & startup (`BUY001`–`BUY003` excluded).
- **W2–W3 UI, Recharge & Withdrawal:** Shared `public/common/wallet/*`, `/farmer/pages/wallet.html`, `/buyer/pages/wallet.html`, My Wallet cards & sidebar navigation on both dashboards, Buyer demo recharge (presets ₹500–₹10,000, custom up to ₹1,00,000, idempotent), Farmer simulated withdrawal (`withdrawals` blocked for buyers).
- **W4–W6 Marketplace Coordination:** `Place Bid` shows available/required/remaining balance + shortage + Add Demo Money shortcut and atomically reserves funds on submission; `acceptBid` atomically settles buyer debit, farmer credit, reservation settled, stock, 1 shared transaction (`demo_wallet`/`demo_settled`), receipts, and releases invalidated bids; rejection/listing close/price-range invalidation release active reservations. Legacy pre-wallet bids & transactions are preserved cleanly.
- **W7–W9 History, Receipts, AI & Verification:** Paginated filterable ledger, downloadable HTML/printable receipts (`DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE`), role notifications, read-only local wallet Q&A via `Ask AI` (`kn`/`en`/`hi`), and comprehensive tests in [tests/wallet/wallet.test.js](file:///C:/Users/HP/Downloads/AI%20AGRI%20HACK%202.1/AI%20AGRI%20HACK%202/AI%20AGRI%20HACK%202/tests/wallet/wallet.test.js).

## 3. Automated test results

- `npm.cmd test` (`node --test`): **39/39 tests passing** (`tests/stage4.test.js`, `tests/farmer/stage5.test.js`, `tests/farmer/portal.test.js`, `tests/buyer/portal.test.js`, `tests/ai/phase8.test.js`, `tests/ai/phase9.test.js`, `tests/wallet/wallet.test.js`).
- See [WALLET-TESTING.md](file:///C:/Users/HP/Downloads/AI%20AGRI%20HACK%202.1/AI%20AGRI%20HACK%202/AI%20AGRI%20HACK%202/docs/WALLET-TESTING.md) and [AI-INTEGRATION-HANDOVER.md](file:///C:/Users/HP/Downloads/AI%20AGRI%20HACK%202.1/AI%20AGRI%20HACK%202/AI%20AGRI%20HACK%202/docs/AI-INTEGRATION-HANDOVER.md).

## 4. Startup & URLs

- **Startup command:** `npm start` (runs `node server.js`, bound to `http://127.0.0.1:3000`)
- **Entry URL:** `http://127.0.0.1:3000/`
- **Portal Selection:** `http://127.0.0.1:3000/common/pages/portal-selection.html`
- **Farmer Portal:** `http://127.0.0.1:3000/farmer/`
- **Buyer Portal:** `http://127.0.0.1:3000/buyer/`
- **Buyer Dashboard (authenticated):** `http://127.0.0.1:3000/buyer/pages/dashboard.html`
- **Health endpoint:** `http://127.0.0.1:3000/api/health`

## 5. Exact remaining tasks

- Perform manual browser/device verification (responsive 320px–1280px UI, live Kannada Sarvam STT/TTS & English/Hindi Web Speech mic/speaker playback, live Gemini Q&A when `AI_CLOUD_ENABLED=true`, multi-profile Farmer + Buyer live flow, browser close/reopen session persistence, and physical camera checks on Farmer scanning).
- Supply the vegetable image dataset and run `training/vegetable-classifier/prepare-dataset.py` + Google Colab `training-notebook.ipynb` to produce `public/models/vegetable_classifier.tflite` (with updated SHA-256 in `vegetable-classifier-manifest.json`), completing live automated inference on `scan-vegetable.html`.
