# Buyer Portal Implementation Guide

## 1. Frontend Pages (`public/buyer/`)
All 18 Buyer Portal HTML pages load `/design-system/css/design-system.css`, `/ai-assistant/css/assistant.css`, `/design-system/js/ui.js`, and `/ai-assistant/assistant.js`.
- Entry & Auth (`public/buyer/css/buyer-auth.css`, `public/buyer/js/auth-api.js`, `public/buyer/js/authentication.js`):
  - `public/buyer/index.html`
  - `public/buyer/pages/register.html`
  - `public/buyer/pages/aadhaar-verification.html`
  - `public/buyer/pages/mobile-verification.html`
  - `public/buyer/pages/otp-verification.html`
  - `public/buyer/pages/registration-details.html`
  - `public/buyer/pages/registration-success.html`
  - `public/buyer/pages/login.html`
- Authenticated Portal (`public/buyer/css/buyer-portal.css`, `public/buyer/js/portal-shell.js`, `public/buyer/js/buyer-api.js`):
  - `public/buyer/pages/dashboard.html` (`dashboard.js`)
  - `public/buyer/pages/browse-vegetables.html` (`browse-vegetables.js`)
  - `public/buyer/pages/vegetable-details.html` (`vegetable-details.js`)
  - `public/buyer/pages/market-analysis.html` (`market-analysis.js`)
  - `public/buyer/pages/place-bid.html` (`place-bid.js`)
  - `public/buyer/pages/my-bids.html` (`my-bids.js`)
  - `public/buyer/pages/purchase-history.html` (`purchase-history.js`)
  - `public/buyer/pages/my-requirements.html` (`my-requirements.js`)
  - `public/buyer/pages/create-requirement.html` (`create-requirement.js`)
  - `public/buyer/pages/profile.html` (`profile.js`)
  - `public/buyer/pages/notifications.html` (`notifications.js`)

## 2. Backend Modules (`backend/buyer/` & Shared Services)
- `backend/buyer/services/buyer-storage.service.js`: Identity validation, buyer account persistence, immutable-field profile updates.
- `backend/buyer/services/buyer-auth.service.js`: Registration & login flows using `DemoVerificationService` (`role: 'buyer'`, separate `'registration'` and `'login'` purposes) and `SessionService` (`agri_buyer_session`).
- `backend/buyer/middleware/buyer-auth.middleware.js`: `createRequireBuyerAuth` verifying `agri_buyer_session`.
- `backend/buyer/controllers/auth.controller.js` & `backend/buyer/routes/auth.routes.js`: `/api/buyer/auth/*`.
- `backend/buyer/controllers/buyer-portal.controller.js` & `backend/buyer/routes/buyer.routes.js`: `/api/buyer/*`.

## 3. Buyer API Endpoints
### Authentication (`/api/buyer/auth`)
- `POST /api/buyer/auth/aadhaar/validate`
- `POST /api/buyer/auth/otp/send`
- `POST /api/buyer/auth/otp/verify`
- `POST /api/buyer/auth/register`
- `POST /api/buyer/auth/login/otp/send`
- `POST /api/buyer/auth/login`
- `GET /api/buyer/auth/me`
- `POST /api/buyer/auth/logout`

### Protected Buyer Portal (`/api/buyer`, requires `agri_buyer_session`)
- `GET /api/buyer/dashboard`
- `GET /api/buyer/profile`
- `PATCH /api/buyer/profile`
- `GET /api/buyer/listings`
- `GET /api/buyer/listings/:listingId`
- `GET /api/buyer/bids`
- `POST /api/buyer/bids`
- `GET /api/buyer/transactions`
- `GET /api/buyer/requirements`
- `POST /api/buyer/requirements`
- `GET /api/buyer/requirements/:requirementId`
- `PATCH /api/buyer/requirements/:requirementId`
- `POST /api/buyer/requirements/:requirementId/close`
- `GET /api/buyer/requirements/:requirementId/responses`
- `GET /api/buyer/notifications`
- `PATCH /api/buyer/notifications/:notificationId/read`
- `POST /api/buyer/notifications/read-all`

## 4. Storage Coordination & Recovery
- `MarketplaceService` places all six shared marketplace stores (`listings`, `bids`, `requests`, `responses`, `transactions`, `notifications`) inside one `CoordinatedStoreGroup` (`backend/shared/services/json-store.service.js`).
- `JsonStore.update` routes automatically through the attached `CoordinatedStoreGroup`, eliminating cross-queue lost updates between notification reads, requirement responses, bid submissions, and bid acceptances.
- Multi-file mutations write an atomic pending recovery journal (`.coord-recovery-journal.json`) before committing store files and recover snapshots if interrupted before completion. Single-process local Node.js runtime assumed.
