# Phase 10 Master Implementation Scope — Digital Wallet System

## Objective & Authorized Scope

Implement **Phase 10 — Complete Farmer and Buyer Digital Wallet System** (`W1`–`W9`) across the existing AI Agriculture hackathon prototype (`AI AGRI HACK 2`):

- Separate simulated digital wallet (`INR`, integer paise internally) for every registered Farmer and registered Buyer, opening at `₹0` (`0` paise).
- Shared backend subsystem under `backend/wallet/` (`money.js`, `wallet.service.js`, `wallet.controller.js`, `wallet.routes.js`) integrated with `MarketplaceService` (`CoordinatedStoreGroup` + `.coord-recovery-journal.json` rollback recovery).
- Shared frontend wallet modules under `public/common/wallet/` (`wallet.js`, `wallet-api.js`, `receipt.js`, `wallet.css`), plus dedicated Farmer (`public/farmer/pages/wallet.html`) and Buyer (`public/buyer/pages/wallet.html`) pages and dashboard **My Wallet** services.
- Demo Buyer Recharge (`₹500`–`₹10,000` presets + custom up to `₹1,00,000`), Demo Farmer Withdrawal (simulated, no bank account details collected), atomic Bid Funds Reservation, automatic Payment Settlement on bid acceptance, automatic Release on rejection / listing update / listing closure / stock exhaustion, paginated ledger history, downloadable HTML/printable demo receipts, notifications, localized Kannada/English/Hindi dictionaries, and read-only contextual Ask AI assistance.

## Hard Constraints Preserved

- **DEMO WALLET — NO REAL MONEY:** No real payment gateway, bank account numbers, UPI PINs, or real transfers.
- All existing Farmer Portal (12 pages), Buyer Portal (20 pages), Phase 8 MediaPipe vegetable recognition runtime, Phase 9 contextual AI assistant, and pre-wallet historical compatibility remain intact.
