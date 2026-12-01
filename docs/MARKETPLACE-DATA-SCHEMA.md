# Marketplace & Agriculture Data Schemas

All persistent application data resides in local JSON files outside `public/`. Writes use `JsonStore` (serialized per-file queues + atomic temp-file rename) and `CoordinatedStoreGroup` (multi-file lock with snapshot rollback).

## 1. Agriculture Datasets (`data/agriculture/`)
- **`vegetables.json`:** `vegetableId`, `names.{en,kn,hi}`, `unit` (`"kg"`), `image`, `active`.
- **`market-prices.json`:** 245 records (35 consecutive days per vegetable, `2024-10-27`–`2024-11-30`). Fields: `vegetableId`, `marketName`, `district`, `date`, `pricePerKg`, `minPricePerKg`, `maxPricePerKg`, `source`, `demo`.
- **`weather.json`:** `location`, `temperatureC`, `conditionKey`, `conditionLabel.{en,kn,hi}`, `humidityPct`, `rainProbabilityPct`, `source`, `updatedAt`, `demo`.

## 2. Buyer Datasets (`data/buyer/` & `data/private/`)
- **`data/buyer/buyers.json`:** Fictional wholesale/retail fixture buyers (`BUY001` Suresh Traders, `BUY002` Green Mart, `BUY003` City Foods): `buyerId`, `businessName`, `location`, `type`, `demo`.
- **`data/private/buyer-demo-identities.json`:** 4 fictional demo buyer registration identities (`BUY004`–`BUY007`): `buyerId`, `demoAadhaar`, `demoMobile` (preserving leading zeroes).
- **`data/buyer/buyer-accounts.json`:** Registered buyer accounts: `buyerId`, `demoAadhaar`, `fullName`, `mobile`, `state`, `district`, `taluk`, `village`, `preferredLanguage`, `demoAadhaarValidated`, `simulatedOtpVerified`, `registrationCompleted`, `createdAt`, `updatedAt`.
- **`data/private/buyer-sessions.json`:** SHA-256 hashed `agri_buyer_session` tokens, independent of farmer `data/private/sessions.json`.

## 3. Marketplace Datasets (`data/marketplace/`)
- **`listings.json`:** `listingId`, `farmerId`, `vegetableId`, `initialQuantityKg`, `availableQuantityKg`, `soldQuantityKg`, `qualityGrade` (`Grade A|B|C`), `minPricePerKg`, `maxPricePerKg`, `location`, `status` (`active|sold_out|closed`), `createdAt`, `updatedAt`, `demo`.
- **`bids.json`:** `bidId`, `buyerId`, `listingId`, `farmerId`, `requestedQuantityKg`, `offerPricePerKg`, `totalOfferValue`, `status` (`pending|accepted|rejected`), `eligible`, `validationIssue`, `clientRequestId`, `createdAt`, `updatedAt`, `demo`.
- **`purchase-requests.json`:** `requirementId`, `buyerId`, `vegetableId`, `requiredQuantityKg`, `minExpectedPrice`, `maxExpectedPrice`, `location`, `preferredQualityGrade` (optional), `requiredDeliveryDate` (optional), `note` (optional), `status` (`open|closed`), `createdAt`, `updatedAt`, `demo`.
- **`requirement-responses.json`:** `responseId`, `requirementId`, `buyerId`, `farmerId`, `listingId`, `vegetableId`, `offeredQuantityKg`, `offeredPricePerKg`, `message`, `status`, `createdAt`, `demo`.
- **`transactions.json`:** `transactionId`, `bidId`, `listingId`, `farmerId`, `buyerId`, `vegetableId`, `quantityKg`, `pricePerKg`, `totalAmount`, `transactionDate`, `status` (`completed`), `paymentMode` (`demo_wallet` | `legacy_demo`), `paymentStatus` (`demo_settled` | `pre_wallet`), optional `walletTransferId`, `reservationId`, `settledAmountPaise`, `settledAt`, `receiptId`, `demo`.
- **`notifications.json`:** `notificationId`, `recipientRole` (`farmer|buyer`, legacy farmer records default to `farmer`), `farmerId` or `buyerId`, `type`, `relatedRecordId`, `localizedMessageKey`, `createdAt`, `read`, `readAt`, `demo`.

## 4. Relational Integrity & Coordination
`farmerId` (from `agri_farmer_session`) -> `listingId` <- `bidId` (from `agri_buyer_session`) -> `transactionId`. Client-supplied `farmerId` and `buyerId` fields are ignored on all authenticated endpoints. All six `data/marketplace/` files and all four `data/wallet/` files (`wallets.json`, `wallet-ledger.json`, `wallet-reservations.json`, `wallet-withdrawals.json`) share a single `CoordinatedStoreGroup` queue and `.coord-recovery-journal.json` rollback recovery mechanism. See [WALLET-DATA-SCHEMA.md](file:///C:/Users/HP/Downloads/AI%20AGRI%20HACK%202.1/AI%20AGRI%20HACK%202/AI%20AGRI%20HACK%202/docs/WALLET-DATA-SCHEMA.md).
