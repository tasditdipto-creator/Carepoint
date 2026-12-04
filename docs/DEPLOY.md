# How Carepoint goes online

**Live site:** https://carepoint-f0e6c.web.app (Firebase Hosting)
**Database rules:** `firestore.rules`, deployed together with the site

## Every day
Merge a pull request into `main` → the GitHub Actions workflow **Deploy** puts the site and the
security rules online. Watch it in the repo's **Actions** tab.
No passwords or keys are stored anywhere: GitHub proves who it is to Google
(Workload Identity Federation), and only this repo's `main` branch is allowed.

## Free plan (now)
Firebase **Spark** (no card): website, sign-in, database and staff roles all work.
The AI Care Assistant shows "coming soon", because it needs the `/api` server (Cloud Functions),
which Google only offers on the Blaze plan.

## Switching on the server later (Blaze)
1. Upgrade the Firebase project to **Blaze** and set a budget alert.
2. In Google Cloud Shell, signed in as the owner, run:
   `curl -sSL https://raw.githubusercontent.com/tasditdipto-creator/Carepoint/main/scripts/setup-google-cloud.sh | WITH_SERVER=1 bash`
3. Add the GitHub repository variable `USE_BLAZE` = `true`.
4. Merge anything (or run **Deploy** from the Actions tab). The workflow then uses
   `firebase.blaze.json`, which adds the `/api` rewrite and the Cloud Functions `api` (Mumbai).

## One-time setup (done once; safe to repeat)
1. In Google Cloud Shell, signed in as the owner, run:
   `curl -sSL https://raw.githubusercontent.com/tasditdipto-creator/Carepoint/main/scripts/setup-google-cloud.sh | bash`
2. Add the printed values as GitHub **repository variables**
   (Settings → Secrets and variables → Actions → Variables):
   `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOY_SERVICE_ACCOUNT`, `FIREBASE_PROJECT_ID`.
3. Make the owner super admin: in the Firebase console → Firestore → Data, create the document
   `staffInvites/<owner's gmail in lowercase>` with fields `email` (same email), `role` = `super_admin`,
   `invitedBy` = `console`… then sign in to the site with that Google account. (Claude did this once.)

## What runs where
| Part | Where | Who can change it |
| --- | --- | --- |
| Website (`dist/`) | Firebase Hosting | Deploy workflow |
| Security rules | Firestore | Deploy workflow |
| Staff roles | Firestore `staff/` documents | Super admin (Team & Roles screen) |
| `/api` server (`functions/`) — Blaze only | Cloud Functions, service account `carepoint-functions` | Deploy workflow |
| Web settings (`.env.production`) | In the repo — public, not secret | Pull request |
