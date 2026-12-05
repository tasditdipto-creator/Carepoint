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
- Super admin: the owner's Gmail, tasditdipto@gmail.com — bootstrapped once with a `staffInvites/` document created in the Firebase console (not in the code).
- **Free plan for now (owner's choice, 5 Dec 2026):** Firebase Spark. Website, sign-in, database and staff roles work; the AI Care Assistant shows "coming soon". Upgrade path is ready: `firebase.blaze.json`, `functions/`, `WITH_SERVER=1` setup, repo variable `USE_BLAZE=true` (docs/DEPLOY.md).
- Staff roles moved from server-set custom claims to Firestore `staff/{uid}` documents + `staffInvites/{email}` (works without a server). Replaces the Phase 0.2 claims design.
- Firebase: new project **carepoint-f0e6c** owned by the owner. Google sign-in on; Firestore `(default)` in asia-south1 (Mumbai), production mode; rules published; web app `carepoint-web` registered. Gemini-in-Firebase and Google Analytics turned off (Analytics comes back with cookie consent in 1.17).
- Public web settings live in `.env.production` (committed; not secret).
- AI uses **Vertex AI** with the functions' service account (no Gemini API key).
- Deploys: GitHub Actions + Workload Identity Federation (no keys). See `docs/DEPLOY.md`.
- Package manager: npm (`bun.lock` removed).
- Staff roles for now: all four roles can use the admin panel; only `super_admin` manages the team. Finer permissions (e.g. finance read-only) come with Phase 1 payments.
- Later Phase 1 items that need a server (urgent-alert SMS/WhatsApp, payment confirmation, quick-visit matching, scheduled jobs) will wait for Blaze or be designed to work without it where safe.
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
- Server code moved to `functions/` (Cloud Functions 2nd gen, Node 22, asia-south1, service account `carepoint-functions`) — ready for Blaze, not deployed on the free plan.
- `server.ts` is now only the local dev server and reuses `functions/src/app.ts`.
- `firebase.json` (free plan): Hosting (SPA) + Firestore rules, caching and security headers. `firebase.blaze.json` adds `/api/**` → function `api`.
- `.github/workflows/deploy.yml`: deploys hosting + rules on every merge to `main` (adds functions when `USE_BLAZE=true`).
- `scripts/setup-google-cloud.sh`: one-time setup (free services, deployer service account, GitHub link, Hosting site; `WITH_SERVER=1` adds the server parts).
- Staff roles via Firestore `staff/` + `staffInvites/`; Team & Roles screen invites by email; 8 new rules tests.

## Phase 1 — service pages and booking form (owner request, 5 Dec 2026)
Built from the owner's reference picture (kept navy colours and the name "Carepoint", owner's choice).
- Page addresses (React Router): `/`, `/services/<slug>`, `/services/<slug>/book`, `/family`, `/worker`, `/admin`.
- `src/data/services.ts`: the 4 services (elder-care, child-care, home-nursing, special-needs-care),
  each with "What you get" and 4 care types (what's included, worker type, shift).
- `src/pages/ServicePage.tsx`: one page per service (hero, What You Get, care types, call to action).
- `src/pages/BookingWizard.tsx`: 3 steps (Your Needs → Schedule → Review) ending in the family's care plan.
  Price shows "confirmed by Carepoint on a call" (owner's choice until the price list exists).
- Care requests gained `careType`, `planDuration`, `startDate`, `caregiverPreference`; `budgetBdt` 0 = price set by Carepoint.
  Rules + 3 new tests. Admin, worker and "My requests" show these details.
- Care-type cards use icons for now; owner will send real photos (add `image` in services.ts).

## Phase 1 — invites by email and one panel per person (owner request, 5 Dec 2026)
- **Worker invites:** super admin → Admin → Workers → "Invite a nurse or caregiver" (Gmail, name, type).
  Stored in `workerInvites/{email}`; only the super admin creates/lists; the invitee reads/deletes their own.
  The invite only changes which panel the app shows: new profiles still start `pending` and need verification.
  The worker's form is prefilled from the invite; the invite is removed once their profile exists.
- **Invite emails (free plan):** "Send invite on Gmail" opens Gmail with the email already written
  (`src/lib/inviteEmail.ts`); the inviter presses Send. Also "Other email app" (mailto).
  Reason: on the Spark plan Firebase sends only 5 automatic sign-in emails a day. On Blaze, send them automatically.
- **Family invites:** `CaseFamilyAccess` box (add / remove / send invite) for the family member who booked
  (Family Monitor) and for any staff (Admin → Active cases). Still email-matching (`familyEmails`);
  the 1.4 move to `familyUids` invites comes later.
- **Staff invites** also get the Gmail button. `/admin` now shows its sign-in page to signed-out visitors
  (invite emails link there) and "Staff only" to signed-in non-staff.
- **One panel per person (menu + redirects):** staff see every panel; nurses/caregivers (profile or invite)
  see only the Worker Portal and are sent to it from `/family`, `/admin` and after signing in on `/`;
  signed-in families see Home + Family Monitor; visitors also see "Join as Nurse / Caregiver".
  Data access is still enforced by the Firestore rules, not by the menu.
- Self-registration through "Join as Nurse / Caregiver" still works (existing feature); ask the owner
  whether to make the Worker Portal invite-only.
- 6 new rules tests ("Invites by email").

## Phase 1 — Worker Portal redesign: attendance → hourly → daily (owner request, 6 Dec 2026)
Built from the owner's reference dashboard picture (navy colours kept).
- **Layout:** sidebar (Overview, My Assignment, Attendance, Hourly Updates, Daily Report, Find Work,
  My Profile) on computers; scrollable chips on phones. "Emergency? Call 999" card. Files in `src/components/worker/`.
- **Overview:** greeting with photo, 4 cards (today's shift, attendance status, active assignment,
  hourly updates sent), Active Assignment card with Check in, hourly timeline, attendance overview
  (today's progress ring, days/hours this month, last 7 days), recent activities, Daily Care Report.
  The reference's "Your Rating 4.8 (124 reviews)" card was replaced: no real ratings exist yet (spec 1.14).
- **Attendance (spec 1.8, first part):** `careCases/{caseId}/attendance/{shiftDate}`. Check in once per
  day (today in Bangladesh time, checked by the rules), check out once; both times are server time.
  Night / 24-hour shifts that started yesterday stay open until check-out. Family reads, never writes.
  Still to do for 1.8: GPS distance to the patient's map pin and the selfie (needs Storage → Blaze plan),
  missed check-in alerts (needs Cloud Functions → Blaze).
- **Hourly updates:** need check-in first; new optional `activity` (quick-tap chips); vital signs are
  optional ("I checked vital signs this hour"); 0 = not measured (rules allow it, family charts skip it).
  The old form pre-filled fake vitals (120/80, 76 bpm…); now nothing is pre-filled.
- **Daily report:** new optional fields `moodBehavior`, `foodWaterIntake`, `incident`, `incidentDetails`,
  `activities[]`, `activitiesOther`; all old fields kept. Save Draft keeps a draft on the device only.
- **Family Monitor:** "Today with {worker}" card (arrived / left / time on duty, last 7 days, today's
  hourly timeline), activity titles, "vital signs not checked" instead of zeros, new daily report details,
  attendance in the downloaded summary. Admin case view shows attendance.
- 6 new rules tests ("Worker daily work"); 47 pass.

## Open questions for the owner
1. (Later) Upgrade Firebase to Blaze when ready for the AI assistant and server features.
2. Real photos for each care type; price list per service.
2. Later Phase 1 [ASK] items: hotline/WhatsApp numbers, logo files, price list, SMS provider, SSLCommerz account.
