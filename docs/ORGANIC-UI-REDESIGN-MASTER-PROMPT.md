# AI AGRI HACK 2 — COMPLETE UI/UX REDESIGN MASTER PROMPT

## AgriOrganic UI 2.0 — Organic Minimalist Design System

### Existing Project Continuation Using OpenAI Codex in VS Code

## 1. Role and primary objective

Act as a senior frontend developer, UI/UX designer, design-system architect, full-stack integration engineer, accessibility specialist and software testing engineer.

Redesign the complete frontend of my existing AI Agriculture project.

Project name:

AI AGRI HACK 2

Application name:

AI Agriculture

Application tagline:

Connecting Farmers, Buyers and Technology

Expected workspace:

C:\Users\HP\Downloads\AI AGRI HACK 2

Use the currently opened VS Code workspace as the authoritative project location.

I am using OpenAI Codex inside VS Code.

My existing application uses a blue-and-white design system.

I want to completely replace that visual design with Design C — Organic Minimalist.

The new design system shall be called:

AgriOrganic UI 2.0

Redesign every existing application page, shared component and frontend module to follow this new design system.

Make actual source-code changes.

Do not merely provide recommendations, sample designs or implementation suggestions.

Do not create another application.

Do not rebuild the existing backend.

Preserve all completed functionality and existing application data.

## 2. Final selected design

Design style:

Organic Minimalist Agriculture Marketplace

The design must combine:

- Natural agricultural colours.
- Warm cream backgrounds.
- Olive-green primary elements.
- Muted sage-green secondary elements.
- Earthy terracotta accents.
- Clean white cards.
- Natural vegetable imagery.
- Minimal visual clutter.
- Modern readable typography.
- Soft borders and rounded corners.
- Professional marketplace layouts.
- Simple farmer-friendly interactions.

The application should feel like a modern agricultural marketplace rather than a traditional administrative dashboard.

Do not use excessive gradients, glassmorphism, neon colours, heavy shadows or unnecessary animations.

Do not retain the previous blue-and-white theme as the dominant visual identity.

Use light mode only for this redesign unless an existing approved theme-switching feature must be preserved.

## 3. Initial inspection

Before modifying the frontend, inspect the actual project.

Read:

- README.md
- AGENTS.md
- .github/copilot-instructions.md
- docs/PROJECT-REQUIREMENTS.md
- docs/DEVELOPMENT-STATUS.md
- docs/DEVELOPMENT-HANDOVER.md
- docs/DEVELOPMENT-ROADMAP.md
- docs/UI-DESIGN-SYSTEM.md
- docs/AI-ASSISTANT-ARCHITECTURE.md
- Existing Farmer Portal documentation.
- Existing Buyer Portal documentation.
- Existing Wallet System documentation.
- Existing Invoice and Report documentation.

Inspect:

- package.json
- Existing public directory.
- Shared design-system files.
- All existing HTML pages.
- Page-specific CSS.
- Shared frontend JavaScript.
- Existing navigation modules.
- Existing page shells.
- Existing AI assistant frontend.
- Existing localization dictionaries.
- Existing image assets.
- Existing icon assets.
- Existing wallet UI.
- Existing invoice and report UI.
- Existing print styles.

Determine which of the 12 project modules are implemented, partially implemented or pending.

Create an internal inventory of all application pages and their current stylesheet dependencies.

Inspect Git status.

Do not discard existing user modifications.

Do not assume an older project archive represents the latest workspace.

Run the actual current automated test suite before starting the redesign.

## 4. Critical preservation requirements

This task is a complete frontend redesign, not a backend redevelopment task.

Preserve:

- Farmer registration.
- Buyer registration.
- Demo Aadhaar verification.
- Simulated OTP verification.
- Camera-based face detection.
- Persistent login.
- Separate farmer and buyer sessions.
- Existing REST API routes.
- Existing request and response contracts.
- Existing marketplace business logic.
- Vegetable listings.
- Market datasets.
- Statistical forecasting.
- Buyer bidding.
- Farmer bid acceptance and rejection.
- Buyer requirements.
- Farmer responses.
- Inventory management.
- Transaction history.
- Notifications.
- Profile management.
- MediaPipe vegetable recognition.
- Manual vegetable selection.
- Gemini conversational intelligence.
- Sarvam voice integration.
- Browser speech functionality.
- Wallet balances.
- Wallet ledger.
- Bid fund reservations.
- Automatic settlement.
- Demo withdrawals.
- Invoice generation.
- Transaction reports.
- PDF downloads.
- CSV downloads.
- Existing security controls.
- Existing local JSON storage.
- Existing recovery journal.

Do not reset any existing accounts or application data.

Do not change backend business logic merely to accommodate a new visual design.

If an existing module is incomplete, preserve its actual implementation state and document the missing functionality.

Do not fabricate completed features.

## 5. Existing technology stack

Continue using the existing:

- HTML5.
- CSS3.
- Vanilla JavaScript.
- JavaScript ES modules.
- Node.js.
- Express.js.
- REST API architecture.
- Local JSON storage.
- Existing SVG and Canvas charts.
- Existing local image assets.
- Existing localization framework.

Do not introduce:

- React.
- Vue.
- Angular.
- Vite.
- Tailwind CSS.
- Bootstrap.
- Another frontend framework.
- Another backend framework.
- Another database.

Use the existing design-system architecture.

Do not reinstall working dependencies.

## 6. Final colour palette

Replace the previous global blue design tokens with the following palette.

Primary colour:

#3F6212 — Deep Olive Green

Primary hover:

#365314

Primary active:

#2D460F

Secondary colour:

#84A98C — Sage Green

Secondary background:

#E5EBD8

Application background:

#FAF5E9 — Warm Cream

Primary surface:

#FFFFFF

Secondary surface:

#F4F0E5

Accent colour:

#C47F42 — Earthy Terracotta

Primary text:

#292F24 — Dark Olive

Secondary text:

#65715A

Muted text:

#71776B

Border:

#E4DDCE

Success:

#36733A

Warning:

#9A5B18

Error:

#B91C1C

Information:

#526B45

Disabled background:

#E8E7DF

Disabled text:

#73766E

Focus indicator:

#3F6212

Use CSS custom properties.

Suggested semantic token names:

--color-primary

--color-primary-hover

--color-primary-active

--color-secondary

--color-background

--color-surface

--color-surface-secondary

--color-accent

--color-text

--color-text-secondary

--color-text-muted

--color-border

--color-success

--color-warning

--color-error

--color-info

--color-focus

Inspect and preserve existing token names or provide compatible aliases where necessary.

Do not break components that already depend on existing CSS variable names.

Check actual text-to-background contrast.

Darken functional colours where necessary to meet accessibility requirements.

Do not use light sage text on white backgrounds where readability would be poor.

## 7. Typography

Use:

English:

Inter or a suitable existing locally available sans-serif font.

Kannada:

Noto Sans Kannada or an appropriate Kannada-compatible fallback.

Hindi:

Noto Sans Devanagari or an appropriate Devanagari-compatible fallback.

Use a consistent typography hierarchy.

Suggested sizes:

- Main page heading: 28–32px desktop.
- Mobile page heading: 24–28px.
- Section heading: 18–22px.
- Card heading: 16–18px.
- Body text: 15–16px.
- Supporting text: 13–14px.
- Small labels: minimum 12px where appropriate.

Use comfortable line spacing.

Ensure Kannada and Hindi text is not clipped.

Use locally available fonts where possible.

Do not introduce external font dependencies that break offline usage or existing CSP policies.

If additional font assets are required, use properly licensed fonts and document their source.

## 8. Spacing and component styling

Use a consistent spacing scale:

4px, 8px, 12px, 16px, 24px, 32px and 48px.

Suggested corner radii:

- Small components: 8px.
- Buttons: 10–12px.
- Cards: 14–16px.
- Feature banners: 20–24px.
- Assistant panel: 20px.

Use:

- Thin natural-coloured borders.
- Minimal soft shadows.
- Clear component separation.
- Comfortable whitespace.
- Large accessible buttons.
- Consistent form controls.

Avoid:

- Excessive card nesting.
- Heavy gradients.
- Large decorative shadows.
- Unnecessary visual badges.
- Excessively small text.
- Overcrowded dashboards.

## 9. Centralized design system migration

Inspect and update the existing shared design system under:

public/design-system/

Likely files include:

public/design-system/css/tokens.css

public/design-system/css/base.css

public/design-system/css/typography.css

public/design-system/css/layouts.css

public/design-system/css/components.css

public/design-system/css/forms.css

public/design-system/css/animations.css

public/design-system/css/responsive.css

public/design-system/css/design-system.css

public/design-system/js/components.js

public/design-system/js/navigation.js

public/design-system/js/ui.js

Use actual existing filenames.

Do not create duplicate global stylesheets if equivalent files already exist.

Update the centralized tokens first.

Then update shared components.

Then migrate individual pages.

Search for hardcoded legacy blue colours in:

- CSS files.
- Inline styles.
- SVG elements.
- JavaScript-generated HTML.
- Canvas chart colours.
- Shared navigation.
- Voice assistant controls.
- Wallet cards.
- Invoice styles.
- Report charts.

Replace them with semantic design tokens where appropriate.

Do not blindly replace colours in model assets, photographs, logos or third-party vendor files.

## 10. Application branding

Preserve the AI Agriculture application name.

Update the visual presentation of the existing green leaf logo.

Use:

- Deep olive brand colour.
- Minimal agricultural identity.
- Natural leaf or seedling imagery.
- Consistent logo placement.
- Clean application headings.

Preserve the existing logo asset if suitable.

If the existing logo contains incompatible blue accents, adjust the existing editable SVG or CSS styling where possible.

Do not unnecessarily redesign the application logo from scratch.

Do not rename the project.

## 11. Responsive layout requirements

Support:

- Mobile phones from 320px width.
- Tablets.
- Laptops.
- Desktop monitors.

Suggested breakpoints:

- Mobile: below 640px.
- Tablet: 640px to 1023px.
- Desktop: 1024px and above.

Preserve or adapt existing breakpoints.

Desktop:

- Persistent or collapsible sidebar.
- Clear page header.
- Spacious content area.
- Appropriate dashboard columns.
- Well-organized data tables.
- Context-aware assistant side panel.

Mobile:

- Compact top header.
- Responsive content cards.
- Bottom navigation.
- Large touch controls.
- Vertical forms.
- Assistant bottom sheet.

Tablet:

- Adaptive two-column layouts.
- Compact navigation where appropriate.

Prevent horizontal overflow.

Ensure text and buttons remain accessible in all three supported languages.

## 12. Shared navigation redesign

Redesign the existing application navigation using the Organic Minimalist style.

Use:

- Warm cream sidebar background.
- Dark olive navigation labels.
- Minimal outline icons.
- Sage-green active navigation background.
- Strong accessible active-state indicator.
- Clear hover and focus states.

Preserve every existing navigation route.

Do not remove existing service links.

Farmer mobile navigation should provide access to:

- Home.
- Sell.
- Bids.
- Wallet where implemented.
- Profile.

Buyer mobile navigation should provide access to:

- Home.
- Browse.
- Bids.
- Wallet where implemented.
- Profile.

If the current navigation uses History instead of Wallet, ensure History remains accessible through the dashboard or navigation menu.

Keep all existing functionality reachable.

Add no nonfunctional navigation links to pending modules.

## 13. Module 1 — Application foundation and portal selection

Redesign:

- Initial application page.
- Language selection page.
- Farmer and Buyer Portal selection.
- Shared welcome screens.

Use a natural cream background.

Display the AI Agriculture logo prominently.

Use a clean agricultural illustration or existing local farm imagery.

Language selection:

- Kannada.
- English.
- Hindi.

Each language must appear as a large accessible selection card.

Portal selection:

- Farmer Portal card.
- Buyer Portal card.

Use relevant agricultural outline icons or existing illustrations.

Display a short description of each portal.

Preserve existing language preferences and automatic session restoration.

Do not modify authentication or portal-routing behavior.

## 14. Module 2 — Multilingual interface and voice guidance

Redesign the existing centralized voice assistant strip and guidance controls.

Use:

- Sage-green background.
- Olive icons.
- Clear instruction text.
- Compact play, pause, mute and replay controls.
- Existing speed control.
- Existing language control.

Ensure the voice assistant does not obstruct forms or page navigation.

Preserve:

- Sarvam Kannada TTS.
- English Web Speech.
- Hindi Web Speech.
- Existing localization.
- Existing audio cache.
- Audio cancellation.
- Existing provider-routing restrictions.

Do not change provider APIs or speech configuration merely for the visual redesign.

## 15. Module 3 — Farmer registration and authentication

Redesign all existing farmer authentication pages.

Include applicable pages for:

- Farmer Portal entry.
- Registration.
- Aadhaar entry.
- Verification method selection.
- Camera verification.
- OTP verification.
- Farmer details.
- Location details.
- Registration success.
- Login.

Use a clean step-by-step registration interface.

Add a visual progress indicator where compatible with the existing workflow.

Use:

- Warm cream page background.
- White form cards.
- Olive primary buttons.
- Clear field labels.
- Large input controls.
- Helpful inline validation messages.
- Natural success illustrations where existing assets are available.

Preserve all existing form fields, input IDs, data attributes, validation rules and authentication behavior.

Do not change the approved farmer verification methods.

Preserve camera functionality.

Do not collect additional sensitive information.

## 16. Module 4 — Buyer registration and authentication

Apply the same design system to every existing buyer authentication page.

Redesign:

- Buyer Portal entry.
- Registration.
- Name entry.
- Demo Aadhaar entry.
- Mobile verification.
- OTP verification.
- Registration details.
- Registration success.
- Login.

Use visually consistent registration progress indicators.

Preserve the actual approved registration sequence.

Do not change the backend authentication implementation.

Do not remove simulated verification disclaimers.

Preserve persistent buyer login.

## 17. Module 5 — Farmer Dashboard

Completely redesign the existing Farmer Dashboard.

Include:

Header:

- AI Agriculture logo.
- Farmer Portal subtitle.
- Notification icon.
- Profile access.
- Menu control.

Welcome section:

- Actual authenticated farmer name.
- Relevant registered location where already displayed.
- Short localized welcome message.

Primary feature banner:

- Fresh harvest or vegetable selling illustration.
- Start Selling action.
- Short description of camera/manual selection.

Statistics:

- Active listings.
- Pending bids.
- Completed sales.
- Actual demo earnings.
- Existing weather summary.

Wallet summary:

Display the actual available demo wallet balance if Phase 10 is implemented.

Service cards:

- Sell Vegetables.
- My Listings.
- Market Prices.
- Received Bids.
- Buyer Requirements.
- Transaction History.
- My Profile.
- My Wallet.
- Invoices & Reports.
- Existing AI Assistant access.

Include only functioning services or preserve the existing accurately labeled unavailable states.

Use an organized responsive grid.

Do not overcrowd the dashboard.

Market overview:

Display actual existing vegetable market summaries.

Do not hardcode example prices, weather values, balances, user names or statistics.

## 18. Farmer selling and listing pages

Redesign:

- Sell Vegetables.
- Vegetable category selection.
- Vegetable confirmation.
- Market analysis entry.
- Create Listing.
- My Listings.
- Edit Listing.
- Listing details.

Vegetable selection should use natural imagery and clean selectable cards.

Preserve all seven supported vegetables:

- Tomato.
- Onion.
- Potato.
- Green Chilli.
- Cabbage.
- Carrot.
- Garlic.

Create Listing should display:

- Selected vegetable.
- Quantity.
- Quality grade.
- Minimum price.
- Maximum price.
- Selling location.
- Review and publish action.

Use properly spaced form sections.

Keep existing field names, validation and backend submission behavior.

My Listings should display clean cards containing:

- Vegetable image.
- Available quantity.
- Sold quantity.
- Price range.
- Quality.
- Location.
- Listing status.
- Existing edit and close controls.

Use meaningful empty states.

## 19. Module 6 — Market price intelligence

Redesign the existing market analysis pages for both portals.

Use an organic financial analytics style.

Display:

- Vegetable image.
- Selected vegetable name.
- Latest recorded demo price.
- Daily price change.
- Weekly price change.
- Monthly price change.
- Historical minimum and maximum.
- Average price.
- Next-week statistical estimate.
- Actual market name.
- Data observation date.
- Source and DEMO indicator.

Use existing historical records.

Preserve the existing forecasting algorithm.

Chart styling:

- Historical price line: deep olive green.
- Forecast line: terracotta or another clearly distinguishable accessible accent.
- Forecast line style: dashed.
- Grid lines: subtle beige.
- Chart surface: white or warm cream.
- Positive trend: accessible green.
- Negative trend: accessible red.

Keep actual Day, Week, Month and Next Week controls.

Ensure historical and forecast data remain visually distinct.

Do not invent live market data.

Do not change the backend calculation methods.

## 20. Module 7 — Buyer Dashboard and Marketplace

Redesign the Buyer Dashboard into a professional organic marketplace interface.

Include:

- AI Agriculture branding.
- Buyer Portal subtitle.
- Actual buyer information.
- Search access.
- Vegetable categories.
- Available farmer listings.
- Existing marketplace statistics.
- Wallet summary where implemented.
- Notifications.
- Profile access.

Preserve existing Buyer Dashboard services:

- Browse Vegetables.
- Market Analysis.
- My Bids.
- Purchase History.
- My Requirements.
- My Profile.

Also include existing wallet, invoice and report services if implemented.

Marketplace cards must show:

- Vegetable image.
- Vegetable name.
- Farmer display information.
- Available quantity.
- Quality grade.
- Selling location.
- Expected price range.
- View Details.
- Place Bid.

Use clean e-commerce-style cards.

Desktop:

Responsive multi-column product grid.

Mobile:

One-column or two-column layout depending on available space.

Preserve existing search, filters, sorting and backend API integration.

Do not use hardcoded marketplace listings.

## 21. Vegetable details and Place Bid

Redesign the existing Vegetable Details page.

Include:

- Prominent vegetable image.
- Vegetable name.
- Actual farmer information.
- Quality.
- Available stock.
- Selling location.
- Farmer price range.
- Market reference price.
- Market Analysis action.
- Place Bid action.

Redesign the Place Bid page using a clean order-summary layout.

Display:

- Selected vegetable.
- Actual available quantity.
- Farmer price range.
- Offer price input.
- Requested quantity input.
- Total offer amount.
- Buyer wallet information where implemented.
- Reservation explanation.
- Existing validation and confirmation controls.

Use an olive-green primary confirmation button.

Preserve existing bidding validation.

Do not change bid amounts or monetary calculation rules.

Do not automatically submit bids.

## 22. Module 8 — Bidding, requirements and transactions

Redesign:

- Farmer Received Bids.
- Buyer My Bids.
- Farmer Buyer Requirements.
- Buyer My Requirements.
- Create Requirement.
- Farmer responses.
- Farmer Transaction History.
- Buyer Purchase History.
- Notifications.

Use clean status cards and understandable action buttons.

Bid statuses must remain visually distinguishable:

Pending:

Warm amber background with dark readable text.

Accepted:

Soft green background with dark green text.

Rejected:

Soft red background with dark red text.

Invalidated or unavailable:

Neutral background with clear status wording.

Use text labels, not colour alone.

Farmer bid cards must preserve:

- Buyer display information.
- Vegetable.
- Requested quantity.
- Offered price.
- Total offer amount.
- Accept and Reject controls.

Do not change existing accept/reject logic.

Buyer Requirement cards should show actual required quantities, price ranges, locations and responses.

Preserve all existing marketplace filters and actions.

Transaction history should use responsive cards on mobile and readable tables where appropriate on desktop.

## 23. Module 9 — AI Vegetable Recognition

Redesign the existing Scan Vegetable page.

Use:

- Warm cream page shell.
- Minimal dark olive camera controls.
- Clear scanning frame.
- Large camera preview.
- Accessible capture button.
- Clear camera permission instructions.
- Prominent recognition result card.

Display:

- Captured image.
- Actual detected vegetable.
- Genuine model score where available.
- Confirm Vegetable.
- Scan Again.
- Select Manually.

Preserve:

- Existing MediaPipe runtime.
- Existing TensorFlow Lite vegetable classifier.
- Existing BlazeFace model.
- Existing camera permissions.
- Existing local inference.
- Existing camera track cleanup.
- Existing manual fallback.

Do not change classification thresholds without separate authorization.

Do not retrain AI models during the UI redesign.

If the vegetable classifier is missing, retain an accurate unavailable state and manual selection.

Do not fabricate a detection result.

## 24. Module 10 — Context-Aware Ask AI Assistant

Completely redesign the existing conversational assistant interface while preserving its functionality.

Maintain one shared Ask AI button on every applicable application page.

Use:

- Floating olive-green assistant button.
- Minimal assistant icon.
- Localized Ask AI label.
- Soft sage-green assistant surfaces.

Mobile:

Open as a responsive bottom sheet.

Desktop:

Open as a right-side conversational panel.

Include:

- Assistant header.
- Current page context.
- Close button.
- Suggested questions.
- Conversation history.
- Text input.
- Microphone control.
- Send button.
- Speak Answer.
- Replay Answer.
- Clear Conversation.
- Existing cancellation controls.

User messages:

Deep olive background with accessible light text.

Assistant messages:

Warm cream or sage-tinted background with dark text.

Preserve:

- Existing page-context retrieval.
- Existing local-answer service.
- Gemini integration.
- Sarvam Kannada STT and TTS.
- English/Hindi speech recognition.
- English/Hindi speech synthesis.
- Existing privacy controls.
- Existing read-only assistant restrictions.

Do not send additional application data to external AI providers because of the redesign.

Do not create another assistant.

Preserve existing Assistant JavaScript exports and integrations.

## 25. Module 11 — Digital Wallet

Redesign the existing Farmer Wallet and Buyer Wallet pages using a natural fintech-inspired style.

Use a prominent deep olive wallet balance card.

Farmer Wallet:

- Available balance.
- Settled demo earnings.
- Demo withdrawals.
- Recent wallet activity.
- Withdraw Demo Money.
- Receipts.
- Existing AI wallet assistance.

Buyer Wallet:

- Available balance.
- Total balance.
- Reserved funds.
- Demo recharge.
- Purchase expenditure.
- Active reservations.
- Wallet history.
- Receipts.

Use sage-green backgrounds for positive activity.

Use restrained terracotta or red accents for debit activity.

Keep reserve and release events distinguishable from actual settled debits and credits.

Preserve:

- Integer-paise calculations.
- Wallet ownership.
- Wallet ledger.
- Reservations.
- Settlement.
- Idempotency.
- Recovery.
- Existing demo disclaimers.

Do not change wallet balances.

Do not change payment rules.

Do not add real payment processing.

## 26. Module 12 — Automated invoices and transaction reports

Redesign:

- Invoice list.
- Invoice details.
- Farmer sales reports.
- Buyer purchase reports.
- Wallet activity reports.
- Report filters.
- Download controls.
- Existing document previews.

Use a clean professional document style.

Invoice screen:

- White paper surface.
- Olive-green branding.
- Minimal beige accents.
- Clear invoice number.
- Seller and buyer information.
- Vegetable and quantity details.
- Unit price.
- Total amount.
- Demo settlement status.
- Existing mandatory disclaimers.
- Download PDF.
- Print.

Reports:

- Summary statistics.
- Date filters.
- Vegetable filters.
- Transaction tables.
- Existing analytical charts.
- PDF download.
- CSV download.

If the PDF generator has independent hardcoded theme colours, update its branding and visual styling where safely supported.

Do not modify invoice numbers, issued transaction amounts, settlement states or immutable invoice records.

Keep printed documents readable and ink-efficient.

Preserve existing Kannada and Hindi document-rendering safeguards.

Do not introduce another PDF library merely to change colours.

## 27. Profile and account pages

Redesign all existing farmer and buyer profile pages.

Use:

- Generic profile avatar.
- Clear account summary.
- Organized personal information sections.
- Readable location details.
- Edit Profile controls.
- Language preferences.
- Logout.

Preserve immutable account identifiers.

Preserve masking of sensitive identity fields.

Do not expose private Aadhaar data.

Do not expose private reference photographs.

Do not alter existing profile update contracts.

## 28. Forms and validation

Create consistent styling for:

- Text inputs.
- Numeric inputs.
- Select controls.
- Date controls.
- OTP fields.
- Search fields.
- Textareas.
- Radio buttons.
- Checkboxes.
- Confirmation dialogs.

Use:

- Clear labels.
- Comfortable padding.
- Natural border colours.
- Olive focus states.
- Accessible validation messages.
- Clear disabled states.

Do not remove existing required attributes.

Do not rename existing DOM IDs or JavaScript selectors without updating and testing all corresponding references.

Preserve:

- Form submission handlers.
- Validation.
- Input restrictions.
- data-voice-key attributes.
- data-page attributes.
- data-portal attributes.
- Localization keys.

## 29. Icons and image assets

Reuse existing local SVG icons where suitable.

Use a consistent minimal outline icon style.

Recommended icon concepts:

- Leaf.
- Seedling.
- Shopping basket.
- Wallet.
- Camera.
- Chart.
- Bell.
- Profile.
- Receipt.
- Clipboard.
- Gavel.
- Microphone.
- Assistant.

Do not introduce multiple conflicting icon libraries.

Do not install another icon library if existing SVG assets are sufficient.

Reuse existing vegetable image assets.

Use properly licensed local images if additional imagery is necessary.

Do not use third-party image hotlinks as critical application assets.

Do not use complete UI screenshots as webpage backgrounds.

Build actual functional HTML, CSS and JavaScript components.

## 30. Animations and transitions

Use subtle animations only.

Suggested:

- Button hover transitions.
- Card hover transitions.
- Assistant panel slide-in.
- Modal fade-in.
- Loading indicators.
- Smooth focus transitions.

Keep typical transitions around 120–220 milliseconds.

Respect prefers-reduced-motion.

Do not add heavy background animations, unnecessary particles or resource-intensive visual effects.

Preserve usability on low-powered devices.

## 31. Loading, empty and error states

Redesign all existing:

- Loading spinners.
- Skeleton screens.
- Empty marketplace states.
- No bids messages.
- No wallet activity messages.
- No invoice states.
- No report data states.
- Camera unavailable messages.
- AI provider unavailable messages.
- Network errors.
- Form validation errors.

Use consistent visual styling.

Provide clear localized explanations and relevant recovery actions.

Do not hide genuine backend errors behind misleading success messages.

## 32. Accessibility requirements

Target WCAG 2.2 AA where applicable.

Ensure:

- Sufficient colour contrast.
- Visible keyboard focus.
- Logical tab order.
- Semantic HTML.
- Accessible buttons.
- Proper form labels.
- Screen-reader-friendly status announcements.
- Accessible dialog controls.
- Meaningful image alternative text.
- Minimum approximately 44px touch targets for important interactive controls.
- Support for reduced motion.
- Text wrapping for Kannada and Hindi.

Do not communicate important states only through colour.

Test actual keyboard interaction.

Ensure the floating Ask AI button does not cover critical form controls or mobile navigation.

## 33. Multilingual interface preservation

Preserve all existing:

- English localization.
- Kannada localization.
- Hindi localization.
- Language-selection behavior.
- Voice preferences.
- Localized formatting.

Any newly introduced headings, labels or buttons must have matching translation keys in all supported languages.

Do not replace translated UI text with hardcoded English.

Preserve UTF-8 encoding.

Test the redesigned UI in all three languages.

Ensure long Kannada and Hindi strings fit their containers.

## 34. Frontend functionality preservation

The redesign must not break:

- JavaScript event listeners.
- Query selectors.
- Form submissions.
- Fetch API requests.
- Session checks.
- Navigation redirects.
- API response handling.
- Camera initialization.
- MediaPipe inference.
- Microphone recording.
- Voice guidance.
- Chat requests.
- Wallet mutations.
- Invoice downloads.
- Report filters.
- PDF exports.
- CSV exports.

Prefer CSS and reusable component changes over unnecessary JavaScript rewriting.

Where HTML structure changes are necessary, inspect all related JavaScript dependencies before editing.

## 35. Security restrictions

Preserve existing:

- Helmet.
- Content Security Policy.
- Authentication middleware.
- Session cookies.
- Role-specific authorization.
- Rate limiting.
- Safe rendering.
- Private data protections.
- Demo-mode restrictions.

Do not disable CSP to load external fonts, scripts or images.

Do not expose environment variables.

Do not print API credentials.

Do not expose private storage files.

Do not introduce unsafe innerHTML rendering for untrusted data.

Do not modify the existing security architecture solely for appearance.

## 36. Performance optimization

The redesigned UI should remain lightweight.

Use:

- Existing local assets.
- Shared CSS.
- Efficient layouts.
- Lazy image loading where appropriate.
- Optimized SVG assets.
- Minimal animations.
- Existing caching mechanisms.

Avoid:

- Large unnecessary photographs.
- Duplicate stylesheets.
- Duplicate JavaScript modules.
- Loading MediaPipe on unrelated pages.
- Unnecessary external network requests.
- Heavy frontend frameworks.
- Repeated API calls caused by visual updates.

Do not introduce performance regressions on an 8 GB RAM Windows laptop.

## 37. Legacy design cleanup

After migrating all pages, inspect remaining application-owned source files for outdated blue theme references.

Check:

- Hardcoded blue backgrounds.
- Blue navigation bars.
- Blue action buttons.
- Blue focus states.
- Blue chart series.
- Blue assistant bubbles.
- Blue wallet cards.
- Blue invoice headings.
- Old gradient definitions.

Replace outdated branding where appropriate.

Preserve semantic colours and necessary third-party assets.

Do not delete working legacy CSS until all dependent pages have migrated.

Remove unused duplicate styles only after confirming they are no longer referenced.

Do not modify node_modules or third-party MediaPipe runtime files.

## 38. Development batches

Implement the redesign sequentially.

### UI-1 — Baseline inspection and global design tokens

- Inspect current frontend.
- Inventory existing application pages.
- Run baseline tests.
- Update central colours.
- Update typography.
- Update spacing.
- Update shared component foundations.

### UI-2 — Shared components and navigation

- Header.
- Sidebar.
- Mobile navigation.
- Buttons.
- Cards.
- Forms.
- Dialogs.
- Status indicators.
- Loading and error states.

### UI-3 — Entry and authentication

- Language selection.
- Portal selection.
- Farmer authentication.
- Buyer authentication.
- Camera verification.
- OTP pages.
- Registration success.

### UI-4 — Farmer Portal

- Farmer Dashboard.
- Sell Vegetables.
- My Listings.
- Listing creation.
- Received Bids.
- Buyer Requirements.
- Transaction History.
- Profile.

### UI-5 — Buyer Portal

- Buyer Dashboard.
- Browse Vegetables.
- Vegetable Details.
- Place Bid.
- My Bids.
- My Requirements.
- Purchase History.
- Profile.

### UI-6 — Market analysis and recognition

- Farmer market charts.
- Buyer market charts.
- Vegetable scanner.
- Recognition result.
- Manual vegetable selection.

### UI-7 — AI Assistant and voice guidance

- Ask AI button.
- Conversational panel.
- Message bubbles.
- Microphone controls.
- Voice playback controls.
- Page guidance.

### UI-8 — Wallet System

- Farmer Wallet.
- Buyer Wallet.
- Recharge.
- Withdrawal.
- Reservation details.
- Wallet history.
- Receipts.

### UI-9 — Invoices and reports

- Invoice list.
- Invoice details.
- Report dashboard.
- Charts.
- Export controls.
- Printable document branding.

### UI-10 — Complete frontend verification

- Check all existing pages.
- Correct old theme remnants.
- Verify responsive layouts.
- Verify localization.
- Verify navigation.
- Run automated regression tests.
- Verify critical application workflows.
- Update documentation.

After each batch:

1. Save actual changes.
2. Run relevant tests.
3. Record completed pages.
4. Record modified files.
5. Fix discovered defects.
6. Update the development handover.
7. Identify the next unfinished task.

Do not repeat completed batches.

## 39. Browser and responsive testing

Use available browser-testing tools.

Test representative viewport widths:

- 320px.
- 375px.
- 430px.
- 768px.
- 1024px.
- 1366px.
- 1440px.

Verify:

- No horizontal scrolling.
- No overlapping elements.
- No clipped text.
- No hidden primary buttons.
- No broken navigation.
- No unreadable colour combinations.
- Correct form alignment.
- Correct card layouts.
- Correct chart rendering.
- Correct camera preview.
- Correct assistant positioning.
- Correct mobile bottom navigation.
- Correct desktop sidebar.

Test English, Kannada and Hindi.

If automated browser screenshots are available, inspect them and correct visible layout defects.

Do not claim a visual test passed unless it was actually performed.

## 40. Functional regression testing

Run the existing application test suite:

npm.cmd test

Preserve all meaningful existing tests.

Verify:

- Farmer authentication.
- Buyer authentication.
- Session restoration.
- Marketplace browsing.
- Listing publication.
- Market analysis.
- Vegetable recognition fallback.
- Bid submission.
- Bid acceptance.
- Bid rejection.
- Inventory consistency.
- Buyer requirements.
- Notifications.
- AI assistance.
- Voice playback.
- Wallet recharge.
- Wallet reservation.
- Wallet settlement.
- Demo withdrawal.
- Invoice access.
- PDF download.
- CSV export.
- Transaction reports.

Test only features actually implemented in the current workspace.

Document any existing incomplete features separately.

Do not remove security or business-logic assertions merely to make the redesigned application pass tests.

## 41. Development documentation

Create or update:

docs/ORGANIC-UI-REDESIGN-MASTER-PROMPT.md

docs/UI-DESIGN-SYSTEM.md

docs/UI-REDESIGN-IMPLEMENTATION.md

docs/UI-REDESIGN-TESTING.md

docs/DEVELOPMENT-STATUS.md

docs/DEVELOPMENT-HANDOVER.md

README.md

Document:

- New design system name.
- Final colour palette.
- Typography.
- Shared component rules.
- Responsive layouts.
- Redesigned pages.
- Existing functionality preserved.
- Modified files.
- Accessibility checks.
- Test results.
- Remaining limitations.
- Exact continuation point.

Update outdated blue-theme descriptions in active documentation.

Preserve historical implementation records where necessary.

Mark old visual reference images as historical references rather than current design requirements.

Do not delete existing reference images without authorization.

## 42. Workspace safety

Do not:

- Recreate the project.
- Reset databases.
- Delete registered accounts.
- Modify wallet balances.
- Change existing financial amounts.
- Retrain AI models.
- Replace backend APIs.
- Reinstall unnecessary dependencies.
- Introduce another framework.
- Enable paid services.
- Print credentials.
- Run destructive Git commands.
- Commit or push without my explicit authorization.

Keep the existing workspace functional throughout development.

Make targeted changes.

If an unexpected backend issue is discovered, document it separately.

Only make the minimum necessary compatibility correction when required to preserve existing frontend functionality.

## 43. Final acceptance criteria

The redesign is complete when:

- Every existing application page follows AgriOrganic UI 2.0.
- The previous dominant blue-and-white theme is replaced.
- Global colours use centralized semantic tokens.
- Farmer Portal has consistent Organic Minimalist styling.
- Buyer Portal has consistent Organic Minimalist styling.
- All existing authentication pages are redesigned.
- Marketplace cards are visually consistent.
- Market charts follow the new palette.
- Vegetable scanner follows the new design.
- Ask AI interface follows the new design.
- Wallet pages follow the new design.
- Invoice and report pages follow the new design.
- All existing service links remain accessible.
- All three languages remain supported.
- Mobile, tablet and desktop layouts remain usable.
- Existing APIs remain compatible.
- Existing data remains unchanged.
- Existing application functionality remains operational.
- Automated regression tests pass.
- Manual checks and outstanding limitations are documented.

Do not consider the redesign completed merely because tokens.css was updated.

The complete application must be inspected and migrated.

## 44. Final implementation report

After completing the redesign, provide:

1. Actual starting project status.
2. Total existing application pages inspected.
3. Total pages redesigned.
4. Files created.
5. Files modified.
6. Old design components replaced.
7. New shared components.
8. Final colour palette.
9. Farmer Portal redesign status.
10. Buyer Portal redesign status.
11. Authentication redesign status.
12. Market analysis redesign status.
13. AI recognition redesign status.
14. Ask AI redesign status.
15. Wallet redesign status.
16. Invoice and report redesign status.
17. Mobile responsiveness status.
18. Desktop responsiveness status.
19. Localization status.
20. Accessibility status.
21. Actual regression test results.
22. Existing functionality preserved.
23. Remaining issues and limitations.
24. Startup command.
25. Exact next development task.

Distinguish:

- Completed and tested.
- Implemented but requires manual verification.
- Partially implemented.
- Blocked.
- Pending.

## 45. Final execution instruction

Begin implementing the complete UI redesign now in my existing AI AGRI HACK 2 workspace.

Replace the existing blue-and-white design with AgriOrganic UI 2.0 — Organic Minimalist Design.

Use the approved deep olive, sage green, warm cream, white and terracotta palette.

Redesign every existing application page across all 12 project modules.

Update the centralized design system, layouts, shared components, responsive styles, navigation, forms, dashboards, marketplace cards, charts, AI assistant, wallet and document interfaces.

Preserve the complete existing backend, API contracts, authentication, database, AI models, voice integration, marketplace, wallet settlement and invoice generation.

Do not recreate the project.

Do not invent new application data.

Execute UI-1 through UI-10, run the appropriate tests, correct visual defects and provide a final implementation handover.

Stop at the complete UI/UX redesign boundary.