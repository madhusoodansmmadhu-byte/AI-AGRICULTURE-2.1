# Buyer Registration Requirements

## 1. Demo Identity Dataset (`data/private/buyer-demo-identities.json`)
- Contains 4 fictional identities (`BUY004`–`BUY007`), non-conflicting with marketplace fixture buyers `BUY001`–`BUY003` (`data/buyer/buyers.json`).
- Fields: `buyerId` (`BUY004`..`BUY007`), `demoAadhaar` (`000000000005`..`000000000008`), `demoMobile` (`0000000005`..`0000000008`). Leading zeroes preserved as strings.
- No photographs or camera verification required for buyers.

## 2. Simulated OTP Rules
- Accepted only when `DEMO_MODE=true`, server bound to loopback (`127.0.0.1`, `localhost`, `::1`), active unexpired unconsumed challenge matching `role: 'buyer'` and exact `purpose` (`'registration'` or `'login'`), bounded attempts (`5`), resend cooldown (`10s`), and 6-digit numeric OTP (`^\d{6}$`).
- Explicitly displays: `"Demo only — no actual SMS is sent."`

## 3. Account & Session Storage
- Accounts stored in `data/buyer/buyer-accounts.json` (`BuyerStorageService`) with atomic writes and duplicate `buyerId`/`demoAadhaar`/`mobile` prevention.
- Sessions stored in `data/private/buyer-sessions.json` with SHA-256 hashed tokens and HttpOnly `SameSite=Lax` cookie `agri_buyer_session`.
- Raw Aadhaar numbers, OTP challenges, and tokens are never stored in browser `localStorage` or returned in public marketplace responses.
