# Phase 10 Wallet Data Schemas (`data/wallet/`)

All wallet files live outside `public/` under `data/wallet/` and participate in the unified `CoordinatedStoreGroup` queue and `.coord-recovery-journal.json` rollback boundary alongside all 6 `data/marketplace/` files.

## 1. `data/wallet/wallets.json`

- `walletId`: String (`WAL-FARMER-<farmerId>` or `WAL-BUYER-<buyerId>`)
- `ownerRole`: `"farmer"` | `"buyer"`
- `ownerId`: Registered `farmerId` or `buyerId`
- `currency`: `"INR"` (configurable via `WALLET_CURRENCY`)
- `balancePaise`: Safe integer $\ge 0$ (total balance)
- `reservedPaise`: Safe integer $\ge 0$ and $\le \text{balancePaise}$ (`availablePaise = balancePaise - reservedPaise`)
- `status`: `"active"`
- `demo`: `true`
- `createdAt`, `updatedAt`: ISO 8601 timestamps

## 2. `data/wallet/wallet-ledger.json` (Append-Only)

- `ledgerEntryId`, `walletId`, `ownerRole`, `ownerId`
- `eventType`: `"demo_recharge"` | `"funds_reserved"` | `"reservation_released"` | `"purchase_debit"` | `"sale_credit"` | `"demo_withdrawal"`
- `amountPaise` (positive integer), `balanceDeltaPaise` (signed), `reservedDeltaPaise` (signed)
- `balanceBeforePaise`, `balanceAfterPaise`, `reservedBeforePaise`, `reservedAfterPaise`
- `operationId` (idempotency reference), optional `transferId`, `relatedBidId`, `relatedListingId`, `relatedTransactionId`, `relatedWithdrawalId`, `receiptId`, `note`
- `createdAt`, `status` (`"completed"`), `demo` (`true`)

## 3. `data/wallet/wallet-reservations.json`

- `reservationId`, `walletId`, `buyerId`, `farmerId`, `bidId`, `listingId`
- `amountPaise`, `amountRupees`
- `status`: `"active"` -> `"settled"` | `"released"`
- `operationId`, `createdAt`, `updatedAt`, `settledAt`, `releasedAt`, `releaseReason`, `relatedTransactionId`, `demo`

## 4. `data/wallet/wallet-withdrawals.json`

- `withdrawalId`, `walletId`, `ownerRole` (`"farmer"`), `ownerId`
- `amountPaise`, `amountRupees`, `currency`, `operationId`, `receiptId`, `status` (`"completed"`), `note`, `createdAt`, `demo`

## 5. Marketplace Compatibility Extensions

- **`bids.json`:** Wallet-backed bids add `amountPaise`, `walletBacked: true`, `walletReservationId`.
- **`transactions.json`:** Wallet-settled transactions add `paymentMode: "demo_wallet"`, `paymentStatus: "demo_settled"`, `walletTransferId`, `reservationId`, `settledAmountPaise`, `settledAt`, `receiptId`. Historical pre-wallet rows default on read to `paymentMode: "legacy_demo"`, `paymentStatus: "pre_wallet"`.
