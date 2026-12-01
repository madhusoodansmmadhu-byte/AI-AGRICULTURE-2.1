# Centralized multilingual voice assistant

One assistant serves every common, Farmer and Buyer page. Its job is to present the current localized instruction and, when requested or enabled, read it aloud. The browser Speech Synthesis API handles initial speech. All Stage 4 copy and imagery are local to the application.

## Ownership and lifecycle

| File under `public/ai-assistant/` | Responsibility |
| --- | --- |
| `assistant.js` | Shared ES module exporting `Assistant`. Coordinates text, playback, permission, duplicate suppression, cancel/replay and one panel per document. |
| `config/assistant-config.js` | Supported languages and locales, preference keys, rates, speech timing defaults and reviewed local recording manifest. |
| `voice/language-manager.js` | Validates locale codes, loads and caches UTF-8 JSON, resolves message text with its actual language, translates the document and manages preferences. |
| `voice/context-manager.js` | Reads body and focus context from HTML data attributes. |
| `voice/guidance-engine.js` | Maps contexts and registered events to reviewed instructions. Validates semantic parameters for dynamic templates. |
| `voice/voice-engine.js` | Owns sequencing, voice matching, deferred voice discovery, cancellation, browser errors, watchdogs and the provider/fallback contract. |
| `voice/audio-manager.js` | Looks up a manifest entry for the exact language and instruction. Handles local file playback, errors, timeouts, rate and abort. |
| `voice/assistant-ui.js` and `css/assistant.css` | Create the one shared panel, localized labels, instruction, status, speak, mute, repeat, language, speed and expand/collapse controls. |

Each HTML page loads the global stylesheet, UI module, assistant stylesheet and assistant module. The UI module resolves the entry route, loads the dictionary, localizes content, calls idempotent `Assistant.init()` and then `Assistant.introduce()`. Browser back/forward restoration refreshes the page and its preferences. The assistant cancels pending audio on page exit.

## Context and instructions

| Body `data-portal` | Body `data-page` | Introduction key |
| --- | --- | --- |
| common | language-selection | `guidance.language` |
| common | portal-selection | `guidance.portals` |
| farmer | entry | `guidance.farmer` |
| farmer | dashboard | `guidance.farmer_dashboard` |
| farmer | sell-vegetables | `guidance.farmer_sell` |
| farmer | scan-vegetable | `guidance.farmer_scan` |
| farmer | market-prices | `guidance.farmer_market` |
| farmer | create-listing | `guidance.farmer_create_listing` |
| farmer | my-listings | `guidance.farmer_my_listings` |
| farmer | received-bids | `guidance.farmer_bids` |
| farmer | buyer-requirements | `guidance.farmer_requirements` |
| farmer | transactions | `guidance.farmer_transactions` |
| farmer | profile | `guidance.farmer_profile` |
| farmer | notifications | `guidance.farmer_notifications` |
| buyer | entry | `guidance.buyer` |
| buyer | register | `guidance.buyer_register` |
| buyer | aadhaar-verification | `guidance.buyer_aadhaar` |
| buyer | mobile-verification | `guidance.buyer_mobile` |
| buyer | otp-verification | `guidance.buyer_otp` |
| buyer | registration-details | `guidance.buyer_details` |
| buyer | registration-success | `guidance.buyer_success` |
| buyer | login | `guidance.buyer_login` |
| buyer | dashboard | `guidance.buyer_dashboard` |
| buyer | browse-vegetables | `guidance.buyer_browse` |
| buyer | vegetable-details | `guidance.buyer_vegetable_details` |
| buyer | market-analysis | `guidance.buyer_market` |
| buyer | place-bid | `guidance.buyer_place_bid` |
| buyer | my-bids | `guidance.buyer_my_bids` |
| buyer | purchase-history | `guidance.buyer_history` |
| buyer | my-requirements | `guidance.buyer_requirements` |
| buyer | create-requirement | `guidance.buyer_create_requirement` |
| buyer | profile | `guidance.buyer_profile` |
| buyer | notifications | `guidance.buyer_notifications` |

Use one delegated `focusin` listener. Mark a future field with `data-voice-key="registration.enter_mobile"`. Add any new guidance key to the reviewed registry and all three dictionaries. The listener reads the key alone. Typing, changing a value or focusing an unmarked control does not generate speech. Repeating an identical key, language and resolved text is suppressed until the instruction changes or the user requests replay.

Approved future page logic may call the exported interface with structured parameters.

```js
import { Assistant } from '/ai-assistant/assistant.js';

await Assistant.speak('registration.enter_mobile');
await Assistant.speak('market.price_summary', { crop: 'tomato', price: 32 });
await Assistant.speak('recognition.result', { crop: 'onion' });
await Assistant.speak('bid.status', { status: 'accepted' });
```

These are example events. The templates carry no live market data. The guidance engine accepts registered vegetable/status identifiers and a finite, validated numeric price, formats numbers for the message locale and substitutes reviewed labels. Missing or invalid event parameters produce a generic instruction. Unknown keys are ignored. Add templates and allowed parameters centrally for future events. Privacy-sensitive fields receive fixed prompts only.

## Localization and preferences

Use `public/locales/common/{kn,en,hi}.json`. Codes map to kn-IN, en-IN and hi-IN. Each dictionary has the same keys and placeholder names. The page's `lang` attribute changes with the selection. Individual fallback text retains its actual language. An English fallback is visible if a selected translation is missing, and the assistant suppresses mismatched speech.

For new role-specific copy, add parity-matched JSON files under `public/locales/farmer/` or `public/locales/buyer/`, then set `data-locale-namespace="farmer"` or `"buyer"` on the page body. The manager checks the active namespace and common strings for the selected language before English. The Stage 4 entries share the common dictionary.

| localStorage key | Stored preference |
| --- | --- |
| `agri_language` | Validated kn, en or hi. A first visit has no saved choice. |
| `agri_voice_enabled` | Explicit activation through language selection or a request to speak. |
| `agri_voice_muted` | User mute setting, preserved across navigation and language changes. |
| `agri_voice_speed` | 0.75, 1 or 1.25. The default rate is 1. |

When localStorage is blocked the manager can use sessionStorage. If both are unavailable, a validated `lang` query parameter carries only the language between linked pages. Other preferences then last for the current document. `/?change=1` always permits an intentional return to language selection. Read preferences again on history restoration or a cross-tab change.

## Audio sequence

1. Show the instruction using textContent. A new instruction cancels obsolete work. Onboarding displays native choices and waits for user interaction.
2. An explicit choice activates guidance and attempts the language confirmation. Move to portal selection on completion or after a bounded 2.3-second wait. The portal page presents its full introduction even if navigation interrupted the confirmation.
3. When enabled and unmuted, prefer an exact language/region voice. A regional variant of the same language is acceptable. Wait briefly for `voiceschanged` when voices arrive late. Assign the selected voice and its locale explicitly.
4. Speech start/end/error events determine playback state. A watchdog releases a stalled engine. If autoplay is blocked, keep the text and invite the user to press the speaker control. Replay is an explicit exception to duplicate suppression.
5. For unavailable synthesis, consult the local manifest. Add a reviewed filename to `audioManifest[language][instructionKey]` only after placing it in `public/assets/audio/<language>/` and testing it. The audio element verifies load and playback through actual media events. Parameterized messages require live synthesis or text. A failed or missing file yields the localized unavailable state. All three manifests currently have no recordings.

## Provider extension and privacy

`VoiceEngine` accepts a provider with `play(instruction, { signal, rate, onStart })`. The result is `ended`, `unavailable`, `blocked` or `cancelled`. Honor AbortSignal and invoke onStart only after playback starts. The same engine handles local fallback and cancellation for every page.

A later Sarvam AI adapter can use an approved backend endpoint and keep credentials on the server. Decide consent, permitted text, network behavior and failure handling before enabling a remote service. Browser/OS voices may themselves require a device-specific download or connection. Offline recordings require separately verified assets.

Pass only non-sensitive semantic events to the assistant. Never read passwords, OTP values, private identifiers, biometrics, or field contents aloud. Do not persist private records in voice settings. The implementation requests neither a microphone nor speech recognition. It renders text without parsing supplied HTML.

## Stage 4D Sarvam provider

The existing centralized `VoiceEngine` supports a same-origin Sarvam provider for approved static instructions:

- Kannada: cached server audio, Sarvam Bulbul, matching Kannada browser voice, local manifest, then visible text (strictly Sarvam AI on server `/api/voice/synthesize`).
- English: Browser Web Speech API only (no Sarvam fallback).
- Hindi: Browser Web Speech API only (no Sarvam fallback).

`POST /api/voice/synthesize` accepts only a reviewed instruction key and `kn`, `en`, or `hi`. It resolves text from the common localization dictionaries, never accepts arbitrary speech text, and reads `SARVAM_API_KEY` only on the server. The Sarvam TTS configuration is `bulbul:v3`, speaker `shubh`, pace `0.85`, and WAV output. Server cache files are stored under private `data/audio-cache/` and bounded to 200 files. Browser code receives only the WAV response; it never receives or sends the API key.

## Phase 9 Context-Aware Conversational Assistant Extension

- **Shared UI:** All 40 HTML pages automatically receive one shared `Ask AI` drawer (`public/ai-assistant/conversation/chat-ui.js`, `conversation-manager.js`, `page-context.js`, `chat-api.js`) initialized via `public/ai-assistant/assistant.js`.
- **Context & Answer Flow:** Client pages update non-sensitive IDs/draft metrics via `Assistant.updatePageContext(...)`. `ConversationContextService` derives role/owner from session cookies (`agri_farmer_session` / `agri_buyer_session`), enforces `401`/`403` ownership checks, answers deterministic data/guidance queries locally (`LocalAnswerService`), and falls back to guarded `GeminiService` (`gemini-2.5-flash-lite` default) when enabled.
- **Voice Input & Dynamic Answer Speech Routing:**
  - **Kannada (`kn`):** Microphone recording (`<= 20s`, `<= 512 KB`) -> `POST /api/ai/transcribe` (Sarvam `saaras:v4`, strictly `kn-IN`) -> transcript inserted into draft input for review -> optional dynamic answer playback via `POST /api/ai/speak-response` (accepts only server-issued `responseId` stored in bounded `15`-min in-memory cache; never saves private conversational audio to `data/audio-cache/`).
  - **English (`en`) & Hindi (`hi`):** Browser `SpeechRecognition` (`en-IN` / `hi-IN`) for microphone input and Browser `speechSynthesis` for dynamic answer playback. Neither language triggers `/api/ai/transcribe` or `/api/ai/speak-response`.

## Phase 10 Wallet Assistance & Voice Integration

- **Read-Only Wallet Context:** `ConversationContextService` attaches non-sensitive wallet summary statistics (`walletId`, `availableBalanceRupees`, `reservedBalanceRupees`, `totalBalanceRupees`, `settledEarningsRupees`, `settledPurchasesRupees`, `totalWithdrawalsRupees`) for Farmer and Buyer protected pages including `wallet`, `place-bid`, `my-bids`, `received-bids`, `transactions`, and `purchase-history`.
- **Deterministic Wallet Answers (`LocalAnswerService`):** Resolves wallet balance, available/reserved explanations, settled income/purchase totals, withdrawal allowance, recharge instructions, and bid shortage guidance locally in `en`/`kn`/`hi` without calling Gemini or exposing any wallet mutation methods.
- **Static Wallet Voice Prompts:** Reviewed keys (`guidance.farmer_wallet`, `guidance.buyer_wallet`, `wallet.insufficient_balance`, `wallet.recharge_done`, `wallet.withdrawal_done`, `wallet.payment_settled`, `wallet.reservation_released`) follow strict Sarvam (`kn`) vs Web Speech (`en`/`hi`) routing.
