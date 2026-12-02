# AI Agriculture

Connecting Farmers, Buyers and Technology.

AI Agriculture is a multilingual local demo marketplace. Farmers publish vegetables, review bids and manage sales. Buyers find produce, submit funded bids, publish requirements and review purchases. The two portals have separate authenticated sessions and demo wallets. The 42 application pages share AgriOrganic UI 2.0 and guidance in Kannada, English and Hindi.

## Run locally on Windows

From the project root with the existing dependencies installed, run `npm.cmd start` and open [AI Agriculture](http://127.0.0.1:3000/). The default listener is loopback. Keep demo authentication on loopback. Existing local configuration controls optional services. No cloud key or paid service is needed for local guidance or manual vegetable selection.

## Verification and design

- Run the Node regression suite with `npm.cmd test`. The [testing guide](docs/UI-REDESIGN-TESTING.md) explains isolated storage and the repeatable Chrome checks.
- See the [design system](docs/UI-DESIGN-SYSTEM.md), [implementation and page inventory](docs/UI-REDESIGN-IMPLEMENTATION.md), [development status](docs/DEVELOPMENT-STATUS.md) and [handover](docs/DEVELOPMENT-HANDOVER.md).
- Serve only `public/`. Routes, sessions, payments and private JSON stores stay behind the existing Express server. Wallet activity is simulated. Downloaded HTML wallet receipts are not tax invoices.
- The vegetable recognition runtime and manual workflow are present. Automatic vegetable classification needs the trained model. Invoice lists, reports and PDF/CSV exports are pending.
