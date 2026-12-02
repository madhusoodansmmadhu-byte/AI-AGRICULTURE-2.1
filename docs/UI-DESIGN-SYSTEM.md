# AgriOrganic UI 2.0

AI Agriculture connects farmers directly with buyers. Its subtitle is “Connecting Farmers, Buyers and Technology.” Version 2.0 is the approved light-mode design for all common, Farmer and Buyer pages. The [redesign brief](ORGANIC-UI-REDESIGN-MASTER-PROMPT.md) authorizes this change. The [implementation inventory](UI-REDESIGN-IMPLEMENTATION.md) maps the pages to their stylesheets.

## Palette

Use the semantic properties in `public/design-system/css/tokens.css`. Existing property names such as `--primary`, `--navy` and `--light-blue` retain compatibility with older components.

| Use | Colour | Treatment |
| --- | --- | --- |
| Primary / hover / active | `#3F6212` / `#365314` / `#2D460F` | Leaf, primary buttons, wallet balance, chart history |
| Sage / sage tint | `#84A98C` / `#E5EBD8` | Selected navigation, guidance and supporting surfaces |
| Page / surface / secondary surface | `#FAF5E9` / `#FFFFFF` / `#F4F0E5` | Warm page, white controls and cards, neutral details |
| Terracotta / terracotta ink | `#C47F42` / `#875022` | Accent and darker forecast line or text |
| Primary / secondary / muted text | `#292F24` / `#65715A` / `#71776B` | Headings and functional text. Supporting copy on tints uses darker `--muted` (`#606B55`). |
| Divider / form outline | `#E4DDCE` / `#878D7B` | Light card borders and stronger interactive outlines |
| Success / warning / error / information | `#36733A` / `#9A5B18` / `#B91C1C` / `#526B45` | Pair each with text, a symbol or a line pattern |
| Disabled surface / text | `#E8E7DF` / `#73766E` | Apply native disabled behavior where appropriate |
| Keyboard focus | `#3F6212` | Three-pixel outline with a contrasting inner edge |

## Typography and spacing

English uses Inter, Segoe UI, system UI and Arial. Kannada uses Noto Sans Kannada, Nirmala UI and Tunga. Hindi uses Noto Sans Devanagari, Nirmala UI and Mangal. These are installed-font stacks. No remote font or font download is required. The language manager sets document and translated-element language. Retain native script names and allow wrapping. Kannada and Hindi headings, controls and labels use additional line height.

The fluid main heading runs from about 25 to 32px. Section headings run from 18 to 22px. Card headings are about 17px, body text 16px, supporting text 14px and compact labels at least 12px. Use the 4, 8, 12, 16, 24, 32 and 48px spacing scale. Controls have roughly 10px corners, cards 16px, feature frames 24px and assistant panels 20px. Reserve a soft shadow for surfaces that need separation. Typical transitions last 160ms and honor reduced motion.

## Page structure

Every application page declares `data-portal` and `data-page`. It loads `/design-system/css/design-system.css`, `/design-system/js/ui.js`, `/ai-assistant/css/assistant.css` and `/ai-assistant/assistant.js`. Keep the assistant outside the main content and use the shared language manager. Keep untrusted values in text nodes.

- **Entry and registration.** Use a brand header, one primary action per step, visible demo notices, large labelled fields and the existing step sequence. Registration progress reflects the selected branch. Place the language choices beside the local harvest photograph on wide screens and below it on phones. Use decorative alt text when adjacent text already conveys the meaning.
- **Portal navigation.** Both role styles import `/design-system/css/portal.css`. At 1024px and above the sidebar stays visible. Below 1024px the drawer provides every destination. The mobile dock contains Home, Sell or Browse, Bids, Wallet and Profile, plus a separate Ask AI action. History remains reachable through the menu and dashboard. Use sage and an inset edge for the active section.
- **Responsive content.** Below 640px, stack forms and feature cards. Portal choices and appropriate form grids expand at 640px. The language page splits its photograph and choices at 800px. Size columns with flexible tracks and allow long translated labels to wrap. Do not lock field heights or put controls over content.
- **Marketplace.** Use local vegetable artwork, grade, real public farmer details, available kg, the actual price range, location and separate details/bid links. Work with the existing data and preserve individual availability states.
- **Markets and recognition.** The shared SVG chart pairs solid olive history with dashed dark terracotta estimates, a legend and numeric summaries. The camera screen provides preview, feedback, capture, retry and manual selection. Only confirmed model output may display a predicted class or score.
- **Wallet and receipts.** Use the olive balance card, labelled totals, purpose-specific ledger entries and explicit demo notices. Reservations and releases must be distinguishable from settled transfers. Receipt preview and print use a white paper surface and semantic table. Downloads carry their own styles and original disclaimer.
- **Guidance and Ask AI.** The sage guidance strip has visible instructions, mute, speak/pause/resume, replay, speed and language controls. Keep its status announcement available when audio fails. Use the single shared assistant as a mobile sheet and a right-side panel from 768px. Keep it reachable and reserve its space on narrow screens.

## Accessibility and interaction

Use links for navigation, buttons for actions and native labelled fields. Keep the skip link, visible focus, meaningful status text, validation associations and native disabled state. Translate accessible names using the same dictionaries as visible labels. Aim for 44px hit areas on primary controls. Keep focus in an open dialog or drawer, support Escape and restore the opener. Do not encode meaning by colour alone. Provide readable visual guidance for muted or unavailable providers. Test at 320, 375, 430, 768, 1024, 1366 and 1440px in Kannada, English and Hindi. Browser automation and remaining physical checks are documented in [verification](UI-REDESIGN-TESTING.md).

## Historical references

All four original PNGs remain private in `design-references/`. They document the original arrangement and interaction sequence. Version 2.0 supplies the current visual rules.

| Original image | Workflow reference |
| --- | --- |
| AI Agriculture Portal Selection UI-1.png | Language choices, two portal choices and shared guidance |
| Farmer Portal Authentication Flow Mockup-2.png | Demo identity entry, verification branches and farmer details |
| AI Agriculture Farmer Portal Dashboard-3.png | Farmer destinations, selling, pricing and bid decisions |
| AI Agriculture Buyer Portal UI Preview-4.png | Buyer navigation, marketplace, bid history and voice controls |

Preserve the supplied leaf, local illustrations, seven vegetable SVGs and historical references. Introduce no external asset dependency or sensitive identifier in public images or accessibility text.
