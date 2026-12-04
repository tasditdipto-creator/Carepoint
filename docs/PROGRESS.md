# Carepoint — Progress Log

## Current phase
Phase 0 — Clean-up and fixes: **done on branch `phase-0-cleanup`**, waiting for the owner to merge it into `main`.
Next: Phase 1 (launch features) — start only when the owner says so.

## Decisions
- Super admin: the owner's Gmail, tasditdipto@gmail.com. Set it as the server setting `SUPER_ADMIN_EMAIL` at deploy time (it is not in the code).
- Firebase: move to a **new Firebase project owned by the owner** (guide: `docs/FIREBASE_SETUP.md`). Not created yet.
- Package manager: npm (`bun.lock` removed).
- Staff roles for now: all four roles can use the admin panel; only `super_admin` manages the team. Finer permissions (e.g. finance read-only) come with Phase 1 payments.
- Booking: a client's choice of worker waits for staff approval (`pending_approval`) before care starts.

## Done (Phase 0)
- 0.1 Rebrand ShebaCare BD → Carepoint.
- 0.2 Hard-coded admin email removed; server-set staff roles; super admin from `SUPER_ADMIN_EMAIL`.
- 0.3 Nurses are BNMC (BMDC only for doctors); field renamed to `licenseOrCertNo`. No data migration needed (new Firebase project).
- 0.4 `npm install` works (conflicting esbuild removed).
- 0.5 Firebase settings in env vars; setup guide written.
- 0.6 All staff roles can use admin lists; Team & Roles tab.
- 0.7 24-hour log slots, ordered from the shift start.
- 0.8 Bangladesh-time dates.
- 0.9 Invited family viewers can't read address/emergency phone; FAQ updated.
- 0.10 Logs/reports must carry the case's exact family list.
- 0.11 Start-up never stays stuck on "Loading…".
- 0.12 Friendly error banner instead of uncaught listener errors.
- 0.13 `testConnection()` removed.
- 0.14 Staff approval before care starts; only staff create cases.
- 0.15 Role-based menus.
- 0.16 Portal panels lazy-loaded.
- 0.17 27 real security-rules tests + GitHub Actions "Checks" workflow (all passing).
- 0.18 AI endpoint: sign-in required, active case or staff only, 10 per day per user (server-side counter in `aiUsage`).

## Known limits / notes
- The Firestore emulator can't be downloaded in Claude's cloud workspace, so rules tests run on GitHub Actions.
- Main JS bundle is still ~1 MB (mostly the Firebase SDK); Phase 1 can split vendor code further.
- The server (`server.ts`) needs `FIREBASE_PROJECT_ID` and Google credentials for roles and the AI limit; Phase 1.1 moves server code to Cloud Functions.

## Open questions for the owner
1. Create the new Firebase project (`docs/FIREBASE_SETUP.md`) and send the web settings.
2. Phase 1 [ASK] items: hotline/WhatsApp numbers, logo files, price list, SMS provider, SSLCommerz account.
