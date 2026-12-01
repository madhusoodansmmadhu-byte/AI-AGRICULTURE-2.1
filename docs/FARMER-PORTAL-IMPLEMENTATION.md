# Farmer Portal Implementation Guide

## 1. Frontend Pages (`public/farmer/pages/`)
All 11 Farmer Portal pages load `/design-system/css/design-system.css`, `/ai-assistant/css/assistant.css`, `/farmer/css/farmer-portal.css`, `/design-system/js/ui.js`, `/ai-assistant/assistant.js`, and share `public/farmer/js/portal-shell.js` and `public/farmer/js/farmer-api.js`.

| Page | Purpose | Script |
| --- | --- | --- |
| `dashboard.html` | Welcome banner, 8 service cards, live KPIs, demo weather & market preview | `public/farmer/js/dashboard.js` |
| `sell-vegetables.html` | Method chooser (`Select from List` / `Scan with Camera`) + 7-veg grid | `public/farmer/js/sell-vegetables.js` |
| `scan-vegetable.html` | Live `getUserMedia()` camera, reticle, transient capture & manual fallback | `public/farmer/js/scan-vegetable.js` |
| `market-prices.html` | Vegetable selector, KPIs, 4-mode SVG charts, deterministic forecast | `public/farmer/js/market-prices.js` |
| `create-listing.html` | Quantity, quality grade, price range, location, gross preview & review | `public/farmer/js/create-listing.js` |
| `my-listings.html` | Status filters, edit modal, close listing, view associated bids | `public/farmer/js/my-listings.js` |
| `received-bids.html` | Listing-grouped buyer bids, eligibility warnings, Accept/Reject actions | `public/farmer/js/received-bids.js` |
| `buyer-requirements.html` | All/Matched requirement tabs and response submission modal | `public/farmer/js/buyer-requirements.js` |
| `transactions.html` | Completed demo sales and separate rejected Bid History tab | `public/farmer/js/transactions.js` |
| `profile.html` | View & edit profile (name, mobile, location, language) + logout | `public/farmer/js/profile.js` |
| `notifications.html` | Unread/read alerts with mark-read controls and destination links | `public/farmer/js/notifications.js` |

## 2. Backend API Routes
### Agriculture & Recognition (`/api/agriculture`)
- `GET /api/agriculture/vegetables`
- `GET /api/agriculture/weather`
- `GET /api/agriculture/market-prices`
- `GET /api/agriculture/market-prices/:vegetableId`
- `GET /api/agriculture/recognition-status`

### Authenticated Farmer Portal (`/api/farmer`, protected by `createRequireFarmerAuth`)
- `GET /api/farmer/dashboard`
- `GET /api/farmer/profile`
- `PATCH /api/farmer/profile`
- `GET /api/farmer/listings`
- `POST /api/farmer/listings`
- `PATCH /api/farmer/listings/:listingId`
- `POST /api/farmer/listings/:listingId/close`
- `GET /api/farmer/bids`
- `POST /api/farmer/bids/:bidId/accept`
- `POST /api/farmer/bids/:bidId/reject`
- `GET /api/farmer/buyer-requirements`
- `POST /api/farmer/buyer-requirements/:requirementId/respond`
- `GET /api/farmer/transactions`
- `GET /api/farmer/notifications`
- `PATCH /api/farmer/notifications/:notificationId/read`
- `POST /api/farmer/notifications/read-all`

## 3. Market Forecasting & Vegetable Recognition
- **Forecasting (`computeDeterministicForecast`):** Computes a 7-day weighted moving average combined with a bounded 14-day OLS linear regression slope and 7-day residual standard deviation band. Clearly labeled as an illustrative demo estimate.
- **Vegetable Recognition (`VegetableRecognitionService`):** Reports `available: false` (`pending_approval`) and excludes BlazeFace. Evaluated options for an 8 GB RAM / integrated graphics laptop are documented in `backend/ai/vegetable-recognition/vegetable-recognition.service.js`.

## 4. Demo Seeding Utility
Run explicitly for a registered farmer (never automatically on registration):
```bash
node scripts/seed-farmer-demo.js --farmerId F001
node scripts/seed-farmer-demo.js --farmerId F001 --reset
```
