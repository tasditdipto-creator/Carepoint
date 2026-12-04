# Carepoint

Home nurse and caregiver agency platform for Bangladesh: families book care and follow hourly updates,
nurses and caregivers register and log care, and Carepoint staff verify workers and run operations.

- Build plan: `docs/CAREPOINT_BUILD_SPEC.md`
- Progress: `docs/PROGRESS.md`
- Security rules explained: `security_spec.md`
- Create the Firebase project: `docs/FIREBASE_SETUP.md`
- How deploys work: `docs/DEPLOY.md`

## Run it on a computer
1. Install Node.js 22 or newer.
2. `npm install`
3. Copy `.env.example` to `.env` and fill in the values (see `docs/FIREBASE_SETUP.md`).
4. `npm run dev` → open http://localhost:3000

## Commands
| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app locally (web + server) |
| `npm run lint` | TypeScript check |
| `npm run build` | Builds the web app into `dist/` |
| `npm run build:functions` | Compiles the `/api` server (Cloud Functions) |
| `npm run test:rules` | Starts the Firestore emulator (needs Java) and runs the security tests |

GitHub runs the type check, build and security tests automatically on every push
(see the **Actions** tab, workflow **Checks**).

## Going online
Merging into `main` deploys the live site automatically. See `docs/DEPLOY.md`.

## Settings (environment variables)
All settings are listed in `.env.example`. The `VITE_FIREBASE_*` values are the public web settings.
Server settings (AI limits, optional `GEMINI_API_KEY` for local testing, service-account credentials) are
server-only and must never be committed.

## Staff roles
Roles (`super_admin`, `care_manager`, `nurse_supervisor`, `finance`) live in Firestore `staff/{uid}` documents.
The super admin invites people by email from **Super Admin → Team & Roles**; the invite turns into a role
when that person signs in with the same Google account. Works on the free Firebase plan.
