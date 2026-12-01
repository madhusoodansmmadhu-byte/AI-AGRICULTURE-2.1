# Farmer Portal Requirements

This document captures the combined requirements for the complete Farmer Portal (Stages 6–14F), combining `design-references/AI Agriculture Farmer Portal Dashboard-3.png`, the common portal & authentication mockups, and the project specifications.

## 1. Visual Authority & Navigation
- **Primary visual authority:** `design-references/AI Agriculture Farmer Portal Dashboard-3.png` (9 mobile screens).
- **Branding consistency:** `design-references/AI Agriculture Portal Selection UI-1.png` (blue-and-white surfaces, green leaf emblem, dark navy headings).
- **Authentication:** Stage 5 demo authentication (`Demo Aadhaar + Camera`, `Demo Aadhaar + Simulated OTP`, persistent `agri_farmer_session` cookie) is preserved without alteration.
- **Navigation:**
  - Mobile & tablet: blue gradient topbar (menu drawer toggle, brand, notification bell with unread count, profile icon) + 5-tab bottom navigation (`Home`, `Sell`, `Bids`, `History`, `Profile`).
  - Desktop (`>= 1024px`): persistent sidebar covering all Farmer Portal destinations + language change + logout.

## 2. Functional Modules
1. **Farmer Dashboard (`dashboard.html`):** Authenticated farmer name, ID, location, generic avatar; 8 service cards (`Sell Vegetables`, `My Listings`, `Received Bids`, `Buyer Requirements`, `Market Prices`, `Transaction History`, `My Profile`, `AI Assistant`); dynamic statistics (`Active Listings`, `Received Bids`, `Total Sales`, starting at `0` for new accounts); compact `Demo Weather` card; compact `Market Price Overview` linked to `market-prices.html`.
2. **Vegetable Catalog (`vegetables.json`):** 7 supported vegetables (`tomato`, `onion`, `garlic`, `potato`, `carrot`, `green-chilli`, `cabbage`) measured in `kg` and priced in `INR/kg`.
3. **Sell Vegetables (`sell-vegetables.html`) & Scanner (`scan-vegetable.html`):** Dual paths (`Select from List` and `Scan with Camera`). Camera workflow uses `getUserMedia()` preferring rear-facing camera, renders scanning reticle, captures transient frame in memory only, releases tracks on exit, and provides explicit manual fallback while automated vegetable classification remains pending model approval. BlazeFace is never reused for vegetables.
4. **Market Price Analysis (`market-prices.html`):** 35-day synthetic Shivamogga APMC dataset per vegetable, metrics (`latestPricePerKg`, `weeklyChangePct`, `sevenDayAverage`, `minPricePerKg`, `maxPricePerKg`), SVG charts (`Price Trend`, `Weekly`, `Monthly`, `Next Week`), and clearly labeled deterministic statistical forecast (`7-day weighted moving average + 14-day linear trend`).
5. **Create Listing (`create-listing.html`) & My Listings (`my-listings.html`):** Full validation, potential gross sale preview, review step, edit/close controls, pending bid revalidation, and status filters (`All`, `Active`, `Sold Out`, `Closed`).
6. **Received Bids (`received-bids.html`):** Fictional buyers (`BUY001`–`BUY003`), explicit farmer Accept/Reject decisions, atomic coordinated stock & transaction updates preventing overselling or duplicate transactions.
7. **Buyer Requirements (`buyer-requirements.html`):** `All Requirements` vs `Matched for Me` (matching active listing vegetable + stock > 0 + overlapping price range) and farmer response submission without premature stock deduction.
8. **Transaction History (`transactions.html`):** Accepted demo sales (`Completed Sales`) separated from rejected offers (`Bid History`); no live payment gateway.
9. **Profile (`profile.html`) & Notifications (`notifications.html`):** Editable farmer profile preserving immutable identity/verification fields, local notification alerts with unread count and mark-read controls.
10. **Multilingual Voice:** Kannada via Sarvam AI only; English and Hindi via Browser Web Speech API only; complete `kn`/`en`/`hi` localization across all pages.
