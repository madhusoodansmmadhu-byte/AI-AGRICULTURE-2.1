# Buyer Portal Requirements (B1–B7)

## B1 — Buyer Authentication & Session Isolation
- Fictional buyer demo identities (`BUY004`–`BUY007`) stored in `data/private/buyer-demo-identities.json` preserving leading zeroes and avoiding conflicts with `BUY001`–`BUY003`.
- Registration flow: Full Name -> 12-digit Demo Aadhaar validation -> Linked 10-digit fictional mobile validation -> Simulated 6-digit OTP challenge (`purpose: 'registration'`) -> Location details & Review -> Save to `data/buyer/buyer-accounts.json` + persistent `agri_buyer_session` cookie.
- Login flow: Registered demo mobile number -> Simulated 6-digit OTP challenge (`purpose: 'login'`) -> Persistent `agri_buyer_session` cookie.
- Independent Farmer (`agri_farmer_session`) and Buyer (`agri_buyer_session`) authorization, preserving portal selection when both roles are signed in.

## B2 — Buyer Dashboard & Navigation Shell
- Welcome banner showing registered buyer name, Buyer ID, location, verification status, and generic buyer avatar.
- Six primary service cards: Browse Vegetables, Market Analysis, My Bids, Purchase History, My Requirements, My Profile.
- Live statistics from stored records: Pending Bids, Accepted Bids, Total Accepted Demo Purchase Value, Unread Alerts.
- Recently available vegetables section showing actual active farmer listings.
- Responsive desktop sidebar (`>= 1024px`), mobile drawer (`< 1024px`), and mobile 5-tab bottom navigation (Home, Browse, Bids, Wallet, Profile). Purchase History remains available from the menu and dashboard. Follow [AgriOrganic UI 2.0](UI-DESIGN-SYSTEM.md).

## B3 — Vegetable Marketplace & Details
- Shared 7-vegetable catalog (Tomato, Onion, Potato, Green Chilli, Cabbage, Carrot, Garlic).
- Search, category tabs, quality grade, location, price range, min quantity filters, and sorting.
- Vegetable Details page with farmer public display (never private Aadhaar/mobile/photos), market reference price, active/closed/sold-out status handling, and other active listings.

## B4 — Market Price Analysis
- Reuses `AgricultureService` and 35-day historical dataset per vegetable.
- Displays latest & previous demo prices, daily/weekly/monthly % changes, trend direction, period min/avg/max, 4-mode SVG charts (`Day`, `7 Days`, `1 Month`, `Next Week`), deterministic statistical estimate, and dataset date/source/stale notices.

## B5 — Bid Placement & My Bids
- Numeric inputs with `+`/`−` steppers, live total offer calculation, review modal, idempotent submission (`clientRequestId`), and server-side validation inside `CoordinatedStoreGroup`.
- My Bids tabs (`All`, `Pending`, `Accepted`, `Rejected`), invalidation notices, and synchronized polling with Farmer Received Bids.

## B6 — Purchase History, My Requirements, Profile & Notifications
- Purchase History reads shared `data/marketplace/transactions.json` (demo sales only).
- My Requirements allows publishing, editing, closing, and reviewing Farmer Responses with compatibility badges and pre-filled Place Bid navigation.
- Buyer Profile allows editing Full Name, Location, Preferred Language while keeping Buyer ID, Demo Aadhaar, Mobile, and timestamps immutable.
- Role-aware notifications (`recipientRole: 'buyer' | 'farmer'`) with unread count, mark-read, mark-all-read, and destination links.

## B7 — Localization, Voice & Testing
- Full `en`, `kn`, `hi` translations under `public/locales/buyer/` with matching keys and parameters.
- Centralized `Assistant` integration with `guidance-engine.js` and `VoiceService` allowlist.
- Regression + Buyer + End-to-End Scenarios A & B automated tests.
