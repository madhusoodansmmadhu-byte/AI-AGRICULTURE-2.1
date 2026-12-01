# AI Agriculture UI Design System

**Version 1.0** applies to both portals, common pages, authentication, dashboards, scanning, listings, pricing, bidding, transactions and the assistant. Read this document before developing or modifying any page.

## Reference and composition

| Repository image | Design to retain |
| --- | --- |
| `design-references/AI Agriculture Portal Selection UI-1.png` | Green leaf mark, centered brand and subtitle, blue corner waves, native-language rows with symbols and chevrons, paired illustrated portal cards, blue voice panel and farmland along the bottom. |
| `design-references/Farmer Portal Authentication Flow Mockup-2.png` | Brand and back controls, one clearly labelled step per screen, large fields, OTP grouping, camera preview and contextual guidance. |
| `design-references/AI Agriculture Farmer Portal Dashboard-3.png` | Shared blue header, white feature cards, profile access, understandable data labels, charts, status and consistent bottom navigation. |
| `design-references/AI Agriculture Buyer Portal UI Preview-4.png` | The same visual language for registration, marketplace, bid history, profile and expandable voice controls. |

All four PNGs were inspected during Stage 4. Keep them outside the web root. Version 1.0 uses original SVG illustrations of a farmer, a buyer at a produce stall and a cultivated landscape. Their subjects, clothing, framing and placement follow image 1. The illustrations and icons contain no user data or interactive labels.

## Shared entry points

Load `/design-system/css/design-system.css` followed by `/ai-assistant/css/assistant.css`. Load `/design-system/js/ui.js` and `/ai-assistant/assistant.js` as ES modules. The global stylesheet imports tokens, base styles, typography, layouts, components, forms, animations and responsive adjustments in that order. Use `components.js` for shared controls and `navigation.js` for application routes. Keep any future page-specific layout scoped to that page.

## Palette and geometry

| Role | Token and value | Use |
| --- | --- | --- |
| Primary | `--primary` #075BB9, `--bright` #008DEB, `--action-top` #086CC5 | Navigation, primary actions and waves. Use the darker action gradient behind white text. |
| Surfaces | `--white` #FFFFFF, `--light-blue` #EAF6FF, `--surface` #F8FBFF, `--sky` #D9EFFF | Cards, page backgrounds and assistant. |
| Text | `--navy` #092D73, `--text` #17324D, `--muted` #64748B | Titles, body and supporting labels. |
| Brand | `--brand-green` #52A923 | Leaf branding and agricultural identity. |
| Borders and focus | `--border` #D5E5F3, `--control-border` #92BCE0, `--focus` #06468E | Dividers, control outlines and keyboard focus. |
| Success | `--success` #16803C, `--success-bg` #E7F7ED | Accepted, confirmed or successful states. |
| Warning | `--warning` #B45309, `--warning-bg` #FFF4D9 | Information that needs attention. |
| Danger | `--danger` #DC2626, `--danger-text` #B91C1C, `--danger-bg` #FEECEC | Rejection or validation errors. The darker text token is used on tinted surfaces. |

Use `--s1` through `--s7` for 4, 8, 12, 16, 24, 32 and 48px equivalents. `--gutter` provides fluid page padding. `--touch` sets the 44px minimum target. Use `--radius-control`, `--radius-card`, `--radius-frame`, `--radius-pill`, `--shadow-card` and `--shadow-frame` for shape and elevation. Primary surfaces stay blue and white. Give semantic colours a text label or icon communicating the same meaning.

## Typography and language

- `--font-en` uses system UI, Segoe UI and Arial. `--font-kn` uses Noto Sans Kannada, Nirmala UI and Tunga. `--font-hi` uses Noto Sans Devanagari, Nirmala UI and Mangal. Each stack ends in a sans-serif fallback. Essential rendering uses installed fonts. Reserve `assets/fonts/` for appropriately licensed bundles.
- Use `.page-title` or h1 (28–36px), `.section-title` or h2 (20–24px), `.card-title` (20px), 16px body and voice text, 15–16px labels and 14px supporting text. Brand and native-script headings wrap naturally.
- Set document language through the shared manager. Keep visible native choices marked with `lang="kn"`, `lang="en"` and `lang="hi"`. Kannada and Hindi use extra line height and normal letter spacing. Avoid fixed text heights.

## Layout, navigation and controls

- Use `.app-layout`, `.app-frame`, `.page-main` and `.heading-block` for common screens. The narrow frame suits a single choice list or authentication step. Brand tools provide back navigation and a language control. Dashboard shells will add profile and implemented notification controls, mobile bottom navigation and a desktop sidebar.
- Below 640px, use a full-width page and one column. At 640–1023px the portal grid has two columns when space permits. At 1024px and above, contain content and retain comfortable line lengths. Test text wrapping, focus and safe-area space at 320px and with enlarged text.
- Use native anchors for navigation, buttons for actions and labelled inputs for data entry. `.button-primary`, `.button-secondary`, `.button-outline`, `.button-success`, `.button-reject` and `.icon-button` share sizing and focus behavior. Give icon-only actions translated accessible names. Disabled actions use native `disabled`.
- Use `.card`, `.portal-card`, `.entry-card`, `.language-choice` and the shared brand header. Use consistent local line icons from `assets/icons/symbols.svg` and the mark from `assets/logo/leaf.svg`. Keep illustrations decorative when adjacent labels supply the same meaning. Supply localized alternatives for informative images.
- Use `.field`, `.field-label`, `.field-control` and `.choice-label` for labelled inputs, selects, radios and checkboxes. Localize placeholders, instructions and validation. Associate errors through `aria-describedby` and `aria-invalid`. Use `.notice`, `.notice-success`, `.notice-error` and `.field-error` where applicable.
- The assistant uses `.assistant-slot` below page content, a compact blue panel, a visible 16px instruction, speaker control and expandable tools. It participates in normal flow, including safe-area spacing on mobile. Voice status uses a polite live region. Keep forms and bottom actions reachable when controls expand.
- Support keyboard order, a skip link, visible focus indicators, screen-reader labels and text feedback for all speech. Test normal text to a 4.5:1 contrast target. Use restrained transitions and respect `prefers-reduced-motion`.

## Components for future modules

| Family | Expected treatment when the module is approved |
| --- | --- |
| Authentication | Form card, labelled fields, OTP group with private guidance, error summary, camera preview and step navigation. |
| Dashboard and profile | Shared feature and profile cards, navigation bar, mobile bottom navigation, desktop sidebar, status badges and meaningful empty states. |
| Marketplace | Vegetable card with local image, readable units, labelled search and filter controls, and primary bid action. |
| Transactions and bids | Transaction card or semantic table with column headings, localized status labels, success/reject actions and an accessible confirmation dialog. |
| Analysis and feedback | Chart container with labels, units and a text summary, loading indicator with status text, warning/success/error messages and reduced-motion behavior. |

## Farmer Portal implementation notes

The Farmer Portal (`public/farmer/pages/*.html`) extends the shared design system via `public/farmer/css/farmer-portal.css` and `public/farmer/js/portal-shell.js` while retaining Version 1.0 visual tokens, leaf branding, and the shared `.assistant-panel`:
- Responsive persistent desktop sidebar (`>= 1024px`) and mobile slide-over drawer (`< 1024px`).
- Blue gradient topbar with notification unread badge and profile shortcut.
- Mobile 5-tab bottom navigation (`Home`, `Sell`, `Bids`, `History`, `Profile`).
- Seven local vegetable SVG illustrations under `public/farmer/assets/vegetables/`.

## Buyer Portal implementation notes

The Buyer Portal (`public/buyer/pages/*.html`) extends the shared design system via `public/buyer/css/buyer-auth.css`, `public/buyer/css/buyer-portal.css`, and `public/buyer/js/portal-shell.js` with the same Version 1.0 tokens and `.assistant-panel`:
- Responsive persistent desktop sidebar (`>= 1024px`) and mobile slide-over drawer (`< 1024px`).
- Blue gradient topbar with buyer notification unread badge and profile shortcut.
- Mobile 5-tab bottom navigation (`Home`, `Browse`, `Bids`, `History`, `Profile`).
- 6-card Buyer Dashboard service grid (`Browse Vegetables`, `Market Analysis`, `My Bids`, `Purchase History`, `My Requirements`, `My Profile`).
