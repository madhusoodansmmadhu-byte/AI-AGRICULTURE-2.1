# AgriOrganic UI 2.0 verification

**Verified on 2 December 2026.** The following results apply to this checkout. Automated browser checks used installed headless Chrome on Windows, local HTTP and disposable identities. No paid service was enabled.

## Results

| Check | Result | What was exercised |
| --- | --- | --- |
| Pre-redesign Node suite | 39 passed, 0 failed | Existing foundation, Farmer, Buyer, recognition, assistant and wallet tests |
| Post-redesign Node suite | 42 passed, 0 failed, 0 skipped | All 39 existing tests plus page resources and translation coverage, localized safe receipt rendering, and voice pause/resume/cancellation |
| All-page responsive run | 882 distinct page/language/width combinations passed | 42 pages × 3 languages × 7 widths. The Farmer demo-ID screen was also visited on both verification branches. |
| Common onboarding and voice | 48 layouts plus three expanded mobile panels passed | First visit, remembered language, return links, change language, browser storage disabled, visible speech feedback, mute, replay and speed |
| Existing authenticated browser smoke test | 8 pages at 375px and 1280px passed | Both sessions, dashboards and wallets, scanner fallback, pricing and an actual local Ask AI answer. No unexpected HTTP errors or uncaught JS exceptions. |
| Local data integrity | All 77 files under `data/` matched their original SHA-256 hashes | Included existing account, wallet, ledger, market and cache files. Checked both paths and hashes. |
| Markup and routes | 42 pages checked. All 567 original static ID occurrences retained. | No duplicate page IDs or missing local static href/src targets in these pages. Protected API checks remain in their original suites. |
| Localization | Key parity in all three namespaces and languages | Every declarative page label resolves in its own namespace or common. Browser rendered Segoe UI for English and Nirmala UI for Kannada and Hindi on this Windows machine. |

### Responsive and keyboard checks

The viewport widths were 320, 375, 430, 768, 1024, 1366 and 1440 CSS pixels. Each language run started with a fresh Chrome profile and created separate Farmer and Buyer accounts through the actual forms. Protected page checks waited for authenticated content. The harness measured document overflow, visible control and heading bounds, control sizes, horizontal text width, and separation between Ask AI and mobile navigation. Common-screen checks also tested vertical clipping and decoded images. Assertions exercised the menu button, drawer focus wrap, Escape, modal dismissal, the assistant composer and restored launcher focus.

Screenshots were inspected for the language picker, Farmer dashboard, Buyer marketplace and wallet, mobile price charts, assistant sheet and desktop panel, and receipt print styling. Selected captures are retained in [the implementation report](UI-REDESIGN-IMPLEMENTATION.md#browser-evidence). This is a geometric sweep of every combination plus visual inspection of representative screens. It is not screen-reader certification or a physical-device test.

### Workflows and financial controls

- Completed both demo OTP registration flows and reached both protected dashboards. The separate Farmer face page and OTP branch were visited. The original authentication suites cover session persistence, scope, challenge validation and access denial.
- Used a simulated camera on the vegetable scanner. Verified capture, snapshot, camera cleanup, missing-classifier feedback and access to the seven manual choices. Both roles rendered all their available market-chart periods. The forecast remained visually distinct.
- Published a listing, searched it by location through the Buyer dashboard, opened its details and used the actual bid form. Recharged ₹1,000 of disposable demo funds, accepted a bid for 3 kg at ₹30/kg and verified both histories. Withdrew ₹10 from the resulting ₹90 Farmer balance. Created a Buyer requirement and opened it from the Farmer portal.
- Retrieved the owner-authorized receipt, checked the HTML attachment, language, amount and embedded offline stylesheet. Opened the printable view under the existing CSP and switched to print media. The Node suite additionally checks release/rejection, insufficient funds, ownership denial, atomic settlement, recovery and receipt data escaping.
- The assistant smoke test obtained a local price answer through a suggested question. Voice routing, provider failures and cancellation have isolated tests. A browser speech double verified that pausing and cancelling leave subsequent playback usable. These checks do not establish microphone or speaker quality.

### Contrast and visual cleanup

The original twelve functional text/background pairs still meet the 4.5:1 check. Additional measurements from the delivered CSS tokens include white on primary olive **7.08:1**, body ink on cream **12.65:1**, supporting text on sage tint **4.61:1**, terracotta ink on white **6.56:1**, and secondary text on cream **4.75:1**. Positive, warning and error text on their respective tints measured **4.97:1**, **4.88:1** and **6.55:1**. Forecasts also use a dashed line. Keyboard focus has an outline and contrasting inner edge. The stylesheet honors reduced motion.

Application-owned CSS, HTML and generated UI were checked for legacy theme colours and gradient rules. Official vendor code, model files, native illustrations and historical references were preserved. Recently corrected issues included keyboard return focus, tight English heading spacing, crossed Buyer back links, untranslated grade/group labels, the mobile guidance overlap and a missing icon request in printable receipts.

## Repeat the checks on Windows

Run these commands from the repository root with the existing dependencies and an installed Chrome or Edge browser. Set `AGRI_BROWSER` to the executable if it is installed elsewhere. Optional `AGRI_SCREENSHOT_DIR` chooses a local output directory. Store test captures outside `public/`.

```powershell
npm.cmd test
node scripts/check-stage4-browser.js
node scripts/check-phase8-9-browser.js
foreach ($language in 'en','kn','hi') {
    node scripts/check-phase8-9-browser.js --organic $language
    if ($LASTEXITCODE -ne 0) { throw "Browser check failed for $language" }
}
```

The authenticated harness serves on loopback and binds temporary roles, sessions, marketplace and wallet stores. The scope of the guest 401 allowance is the role-session probe before registration. The common entry harness allows the documented unconfigured Kannada voice response. The all-page test waits when needed for the normal API rate limit. Browser errors outside those expected conditions fail the checks. The original baseline and first full run were performed in a separate copy. The final Node suite also ran directly in the working checkout, followed by the unchanged-data check.

## Remaining verification

1. On a physical phone at a narrow width and on a desktop, check camera permission grant/denial, face guidance, backgrounding, screen rotation, microphone indicators and release of the hardware.
2. With the owner's configured services and consent, listen to Kannada Sarvam output and try Kannada transcription. Verify browser voice selection, pause, resume and replay on real English and Hindi devices. Live Gemini quality, quota and service availability were not exercised.
3. Walk the registration, marketplace, wallet and assistant flows with a screen reader, enlarged system text, the on-screen keyboard and touch. Assess human translation quality in Kannada and Hindi. Perform a real browser close/reopen with separate profiles.
4. Automatic vegetable accuracy cannot be validated until a separately approved trained classifier is supplied. Standalone invoices, transaction reports and PDF/CSV exports have no implementation to test. Browser print-to-PDF is an operating-system facility and was not counted as an application PDF export.
