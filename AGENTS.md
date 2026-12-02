# AI Agriculture project instructions

AI Agriculture connects farmers directly with buyers. The application subtitle is “Connecting Farmers, Buyers and Technology.”

## Before changing a module

Read this file and the following repository documents in full. Use them across sessions.

1. [UI design system](docs/UI-DESIGN-SYSTEM.md)
2. [Project requirements](docs/PROJECT-REQUIREMENTS.md)
3. [Assistant architecture](docs/AI-ASSISTANT-ARCHITECTURE.md)
4. [Development roadmap](docs/DEVELOPMENT-ROADMAP.md)
5. [Development status](docs/DEVELOPMENT-STATUS.md)

Confirm the requested module, its approved requirements, the relevant mockup and the last verified stage. Identify conflicts with an approved requirement or design before editing. Obtain approval for changes to those standards and unresolved product decisions. Implement and test one authorized stage at a time. Record delivered files, verification, outstanding checks, and the next stage in the status document. Change the design-system version only with an authorized design change.

## Layout and stack

- Maintain HTML5, CSS3, vanilla JavaScript ES modules, one Node.js/Express REST server, JSON datasets and translations, localStorage preferences, and browser Web Speech. Retain the installed MediaPipe, BlazeFace, WebAssembly, and security resources. Use the existing npm scripts, Git history and VS Code workspace.
- Serve assets only from `public/`. Keep backend modules in `backend/`, private datasets in `data/`, and documentation and design references outside the public root.
- Common entry pages belong in `public/index.html` and `public/common/`. Keep Farmer and Buyer HTML, role-specific scripts, styles and assets under `public/farmer/` and `public/buyer/` respectively. Introduce role-specific files when functionality needs them.
- Every HTML page loads `/design-system/css/design-system.css`, `/design-system/js/ui.js`, `/ai-assistant/css/assistant.css`, and `/ai-assistant/assistant.js`. Declare `data-portal` and `data-page` on the body. Both portals use the same visual tokens, components, language manager and assistant.
- Use the AgriOrganic UI 2.0 palette, green leaf branding, accessible controls, and rural-friendly multilingual layout across all modules. Use local assets. Review translated text at 320px and wider, including keyboard focus and the assistant.
- Preserve installed dependencies and working code. Keep the lockfile, environment, ignore rules, models and WASM intact. Explain any genuinely required new package or stack change and obtain prior approval. Configure optional services only in a stage that requires them.

## Historical layout and workflow references

- `design-references/AI Agriculture Portal Selection UI-1.png` — common language and portal selection.
- `design-references/Farmer Portal Authentication Flow Mockup-2.png` — Farmer authentication.
- `design-references/AI Agriculture Farmer Portal Dashboard-3.png` — Farmer workspace and selling flow.
- `design-references/AI Agriculture Buyer Portal UI Preview-4.png` — Buyer workspace and shared voice controls.

Inspect each relevant image before implementing a page. Recreate controls and layout using semantic HTML and local imagery. Treat illustrated identities, records, prices, bids and verification values as mock data. If an image is unavailable, record its expected path and work from the approved design document.

## Data, security and guidance

Keep credentials, .env values, private datasets and reference screenshots out of public responses and logs. Retain Helmet, API rate limiting and the public-only static root. Identity verification is a clearly labelled demo in later stages. Use synthetic identifiers, never real Aadhaar numbers. Require the authorized authentication flow before serving protected features. Keep secrets, identification numbers, OTPs, passwords and biometric data out of voice output, preferences and diagnostics.

Localize all interface and accessibility text in Kannada, English and Hindi using identical JSON keys. Use semantic events and `data-voice-key` with the shared assistant. Preserve mute settings and provide visible guidance when audio is unavailable. Verify the stages using `npm.cmd test` and the browser checks described in the status document. Distinguish automated, physical-device and pending checks.
