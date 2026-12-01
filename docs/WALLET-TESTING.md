# Phase 10 Wallet Testing & Verification Record

## 1. Automated Test Suite (`npm.cmd test` / `node --test`)

All **39/39** automated tests pass across the repository (`tests/wallet/wallet.test.js`, `tests/buyer/portal.test.js`, `tests/farmer/portal.test.js`, `tests/farmer/stage5.test.js`, `tests/stage4.test.js`, `tests/ai/phase8.test.js`, `tests/ai/phase9.test.js`).

### Verified Wallet Scenarios (`tests/wallet/wallet.test.js`)

- **W1 Initialization & Precision:** Strict `rupeesToPaise()` / `computeBidTotalPaise()` integer checks; zero opening balance on new Farmer & Buyer registrations; idempotent `ensureAllRegisteredWallets()`; exclusion of unregistered fixture buyers (`BUY001`–`BUY003`); farmer/buyer role boundaries (`401`/`403`); rejection of negative, zero, >2 decimal, and over-limit amounts (`400`).
- **Scenario A (End-to-End Flow):** Buyer `₹10,000` demo recharge (with duplicate retry idempotency & payload conflict `409`) -> 100 kg Tomato listing -> `40 kg @ ₹52/kg` bid reserves `₹2,080` (`balancePaise = 1,000,000`, `reservedPaise = 208,000`, `availablePaise = 792,000`, Farmer `₹0`, stock `100 kg`) -> Farmer accept settles (`Buyer = ₹7,920`, `reserved = ₹0`, `Farmer = ₹2,080`, stock `60 kg`, 1 transaction `paymentMode: 'demo_wallet'`, paired debit/credit ledger entries) -> History & downloadable HTML receipt (`DEMO PAYMENT RECEIPT — NO REAL MONEY TRANSFERRED — NOT A TAX INVOICE`) -> Farmer `₹500` withdrawal (`available = ₹1,580`) + cross-owner receipt denial (`403`) + `checkConsistency().ok === true`.
- **Scenario B & C & Listing Closure:** Rejection releases `₹2,000` reserve cleanly without stock change or purchase transaction; insufficient balance (`₹1,000` vs `₹2,080`) rejects with `409 insufficient_wallet_balance` (`shortageRupees: 1080`); listing close releases active bid reservations automatically.
- **Concurrency, Recovery & AI:** Concurrent ₹7,000 bids against ₹10,000 balance permit at most 1 bid (`201` + `409`); concurrent duplicate `acceptBid` calls settle once (`200` + `409`); simulated `.coord-recovery-journal.json` pending crash restores clean committed state and passes `checkConsistency()`; AI `Ask AI` wallet Q&A answers deterministically (`source: 'local-data'`) without mutating state.

## 2. Manual Browser & Hardware Checks Remaining

- Physical audio speaker verification of Kannada Sarvam TTS and English/Hindi Web Speech on `wallet.html` and `place-bid.html`.
- Manual cross-session restart walkthrough with live browser tabs open/closed.
