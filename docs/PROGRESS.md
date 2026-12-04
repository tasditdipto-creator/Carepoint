# Carepoint — Progress Log

## Current phase
Phase 0 — done and merged (PR #1).
Phase 1 — **in progress**, in 6 parts, one pull request each:
1. Go online: Hosting + Cloud Functions + automatic keyless deploys (1.1) ← **current, branch `phase-1-launch`**
2. Bangla + English, phone login, accounts, patients & family invites (1.2–1.4)
3. Fixed prices, long-term booking upgrade, quick-visit booking (1.5–1.7)
4. Check-in, easier logs, urgent alerts, notifications (1.8–1.11)
5. Payments (sandbox), verification, reviews & incidents, admin upgrades, PDF reports (1.12–1.16)
6. Homepage rebuild + SEO pages, AI Care Assistant upgrade, legal pages (1.17–1.19)

## Decisions
- Super admin: the owner's Gmail, tasditdipto@gmail.com. Set it as the server setting `SUPER_ADMIN_EMAIL` at deploy time (it is not in the code).
- Firebase: new project **carepoint-f0e6c** owned by the owner. Google sign-in on; Firestore `(default)` in asia-south1 (Mumbai), production mode; rules published; web app `carepoint-web` registered. Gemini-in-Firebase and Google Analytics turned off (Analytics comes back with cookie consent in 1.17).
- Public web settings live in `.env.production` (committed; not secret).
- AI uses **Vertex AI** with the functions' service account (no Gemini API key).
- Deploys: GitHub Actions + Workload Identity Federation (no keys). See `docs/DEPLOY.md`.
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

## Phase 1 — part 1 (go online)
- Server code moved to `functions/` (Cloud Functions 2nd gen, Node 22, asia-south1, service account `carepoint-functions`).
- `server.ts` is now only the local dev server and reuses `functions/src/app.ts`.
- `firebase.json`: Hosting (SPA + `/api/**` → function `api`), functions, Firestore rules; caching and security headers.
- `.github/workflows/deploy.yml`: deploys on every merge to `main` once the repo variables exist.
- `scripts/setup-google-cloud.sh`: one-time setup (services, service accounts, GitHub link, Hosting site).
- Waiting on: owner upgrades to Blaze → run setup script in Cloud Shell → set repo variables → first deploy.

## Open questions for the owner
1. Upgrade Firebase to Blaze (with a budget alert).
2. Later Phase 1 [ASK] items: hotline/WhatsApp numbers, logo files, price list, SMS provider, SSLCommerz account.
