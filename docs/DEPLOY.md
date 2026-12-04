# How Carepoint goes online

**Live site:** https://carepoint-f0e6c.web.app (Firebase Hosting)
**Server API:** Cloud Functions `api` in Mumbai (asia-south1), reached at `/api/...` on the same site
**Database rules:** `firestore.rules`, deployed together with the site

## Every day
Merge a pull request into `main` → GitHub Actions workflow **Deploy** puts everything online
(website, `/api` server, security rules). Watch it in the repo's **Actions** tab.
No passwords or keys are stored anywhere: GitHub proves who it is to Google
(Workload Identity Federation), and only this repo's `main` branch is allowed.

## One-time setup (already done once; safe to repeat)
1. Firebase project on the **Blaze** plan (needed for Cloud Functions), with a budget alert.
2. In Google Cloud Shell, signed in as the owner, run:
   `curl -sSL https://raw.githubusercontent.com/tasditdipto-creator/Carepoint/main/scripts/setup-google-cloud.sh | bash`
3. Add the printed values as GitHub **repository variables**
   (Settings → Secrets and variables → Actions → Variables):
   - `GCP_WORKLOAD_IDENTITY_PROVIDER`
   - `GCP_DEPLOY_SERVICE_ACCOUNT`
   - `FIREBASE_PROJECT_ID` = `carepoint-f0e6c`
   - `SUPER_ADMIN_EMAIL` = the owner's Gmail
   - optional: `AI_DAILY_LIMIT` (default 10), `AI_MODEL` (default gemini-4-hydrogen)
4. Run the **Deploy** workflow once from the Actions tab (or merge anything into `main`).

## What runs where
| Part | Where | Who can change it |
| --- | --- | --- |
| Website (`dist/`) | Firebase Hosting | Deploy workflow |
| `/api` server (`functions/`) | Cloud Functions, service account `carepoint-functions` (Firestore, Firebase Auth, Vertex AI only) | Deploy workflow |
| Security rules | Firestore | Deploy workflow |
| Web settings (`.env.production`) | In the repo — public, not secret | Pull request |
| Server settings (super admin email, AI limits) | GitHub repo variables | Repo owner |
