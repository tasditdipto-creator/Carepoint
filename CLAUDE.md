# Carepoint — notes for Claude Code

## Project
Carepoint is a home nurse and caregiver agency platform for Bangladesh (long-term care + quick nurse visits, family monitoring, worker portal, admin panel).
The full spec is in `docs/CAREPOINT_BUILD_SPEC.md`. Read it at the start of every session, check `docs/PROGRESS.md`, and continue from the current phase.

## The owner
- New to coding with AI. Explain what you did in simple English and say how to test it.
- Ask before: any item marked [ASK] in the spec, anything that costs money or needs a third-party account, deleting data, changing the Firebase project, starting a new phase.

## Commands
- `npm install`
- `npm run dev` (local app)
- `npm run lint` (TypeScript check)
- `npm run build`
- `npm run test:rules` (Firestore rules tests with the emulator; added in Phase 0.17)

## Stack
React 19 + TypeScript + Vite 8 + Tailwind CSS 4. Firebase Auth, Firestore, Storage, Cloud Functions, Hosting. Gemini is called only from server code.

## Rules
- Keep every existing feature listed in section 2 of the spec working.
- Firestore rules stay strict: whitelist keys, check types and sizes, server timestamps, PII only in `private` subcollections. Add rules tests for every rule change.
- No hard-coded emails or secrets; secrets go in env vars / Firebase secrets.
- Dates in the `Asia/Dhaka` time zone.
- All UI text in Bangla + English (once Phase 1.2 is done).
- Never invent statistics, testimonials, reviews, licences or awards. Sample data must be labelled "Sample".
- Nurses are registered with BNMC; doctors with BMDC.
- One branch per phase; commit after each item, with lint and build passing.
- Update `docs/PROGRESS.md` after each item.
