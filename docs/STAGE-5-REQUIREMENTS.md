# Stage 5 Requirements — Farmer Registration and Authentication

This document records the authoritative Stage 5 requirements for AI Agriculture, superseding any earlier conflicting Stage 5 notes.

## 1. Four-Person Fictional Identity Dataset
Stored privately at `data/private/demo-identities.json` (never exposed via `public/` or sent to the browser):
- **F001:** `demoAadhaar`: `"000000000001"`, `demoMobile`: `"0000000001"`, `referencePhoto`: `"F001.jpg"`
- **F002:** `demoAadhaar`: `"000000000002"`, `demoMobile`: `"0000000002"`, `referencePhoto`: `"F002.jpg"`
- **F003:** `demoAadhaar`: `"000000000003"`, `demoMobile`: `"0000000003"`, `referencePhoto`: `"F003.jpg"`
- **F004:** `demoAadhaar`: `"000000000004"`, `demoMobile`: `"0000000004"`, `referencePhoto`: `"F004.jpg"`

Reference photographs reside in `data/private/face-dataset/`. All identifiers are fictional demo strings preserving leading zeroes. Real Aadhaar numbers and UIDAI connections are prohibited.

## 2. Two Independent Verification Methods
Farmer registration provides two independent demo methods, both starting with 12-digit Demo Aadhaar entry validated against `demo-identities.json`:
1. **Method 1 — Demo Aadhaar + Camera Verification:**
   - No OTP or prior mobile entry required.
   - Creates a temporary backend camera-method challenge.
   - Requests front-facing camera access via `navigator.mediaDevices.getUserMedia()`.
   - Uses local MediaPipe Tasks Vision + `blaze_face_short_range.tflite` for real single-face presence detection.
   - Completes an explicitly labeled **simulated** identity verification (`POST /api/farmer/auth/face/verify`).
   - BlazeFace detects face presence only, not identity matching against `F001.jpg`–`F004.jpg`.
2. **Method 2 — Demo Aadhaar + Simulated OTP Verification:**
   - No camera access required.
   - Creates a temporary backend OTP-method challenge (5-minute expiry, single-use, attempt/cooldown limits).
   - Displays masked linked demo mobile number.
   - Accepts **any** 6-digit numeric code (e.g., `123456`, `000000`) when `DEMO_MODE=true` and challenge is active.
   - Records `simulatedOtpVerified` (does not establish genuine phone ownership).

## 3. Common Registration Details & Account Persistence
- Both methods lead to the same registration form collecting: Full Name, Mobile Number, State (default `Karnataka`), District, Taluk, Village/Town.
- Saved locally to `data/farmer/farmers.json` using the dataset's `farmerId` (`F001`–`F004`), preventing duplicate registrations.
- Displays Registration Successful with `farmerId` and demo verification status before navigating to Farmer Dashboard.

## 4. Persistent Automatic Login & Logout
- Persistent backend sessions stored in `data/private/sessions.json` using cryptographically random opaque session IDs (hashed in storage) and `HttpOnly`, `SameSite=Lax` cookies.
- Survives page refresh, browser restart, and Node.js server restart.
- Returning users with a valid session are restored and routed directly to the Farmer Dashboard placeholder (`/farmer/pages/dashboard.html`).
- Logout revokes the backend session and clears the cookie while preserving the farmer account and language preferences.

## 5. Strict Voice Routing & Security Boundaries
- **Kannada (`kn`):** Sarvam AI (`bulbul:v3`, `shubh`, `kn-IN`, WAV, cached in `data/audio-cache/`) ONLY. Playback speed applies client-side via `HTMLAudioElement.playbackRate`.
- **English (`en`) & Hindi (`hi`):** Browser Web Speech API ONLY. Sarvam AI must never be called for English or Hindi.
- All demo verification endpoints must be disabled if `DEMO_MODE !== 'true'`.
- Server binds explicitly to loopback (`127.0.0.1`).
