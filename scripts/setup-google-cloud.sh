#!/usr/bin/env bash
# One-time Google Cloud setup for Carepoint's automatic deploys.
# Run it in Google Cloud Shell (console.cloud.google.com → ">_" button), signed in as the owner:
#
#   Free (Spark) plan:  curl -sSL https://raw.githubusercontent.com/tasditdipto-creator/Carepoint/main/scripts/setup-google-cloud.sh | bash
#   After upgrading to Blaze (adds the /api server):
#                       curl -sSL https://raw.githubusercontent.com/tasditdipto-creator/Carepoint/main/scripts/setup-google-cloud.sh | WITH_SERVER=1 bash
#
# It is safe to run more than once. It creates NO keys or passwords:
#   1. turns on the Google Cloud services Carepoint needs,
#   2. (Blaze only) makes a service account for the /api server (Firestore, Firebase Auth, Vertex AI only),
#   3. makes a service account that GitHub Actions uses to deploy,
#   4. links GitHub to it with Workload Identity Federation (only this repo's main branch),
#   5. creates the Firebase Hosting site if it doesn't exist yet,
# then prints the values to put in the GitHub repo settings (Claude does that step).
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-carepoint-f0e6c}"
GITHUB_REPO="${GITHUB_REPO:-tasditdipto-creator/Carepoint}"
POOL_ID="github"
PROVIDER_ID="carepoint-repo"
WITH_SERVER="${WITH_SERVER:-0}"
RUNTIME_SA_NAME="carepoint-functions"
DEPLOY_SA_NAME="github-deployer"

echo "== Carepoint Google Cloud setup for project ${PROJECT_ID} =="
gcloud config set project "${PROJECT_ID}" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')"
RUNTIME_SA="${RUNTIME_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
DEPLOY_SA="${DEPLOY_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

echo "-- 1/5 Turning on services (takes a minute)…"
# Free services (no billing needed): deploys, hosting, rules.
gcloud services enable \
  iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  firebasehosting.googleapis.com firebaserules.googleapis.com firestore.googleapis.com \
  apikeys.googleapis.com
if [ "${WITH_SERVER}" = "1" ]; then
  # Need the Blaze plan (billing).
  gcloud services enable \
    cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com \
    artifactregistry.googleapis.com eventarc.googleapis.com pubsub.googleapis.com \
    compute.googleapis.com aiplatform.googleapis.com cloudbilling.googleapis.com
fi

grant() { # grant <member> <role>
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="$1" --role="$2" --condition=None --quiet >/dev/null
  echo "   granted $2"
}

if [ "${WITH_SERVER}" = "1" ]; then
  echo "-- 2/5 Service account for the /api server: ${RUNTIME_SA}"
  gcloud iam service-accounts describe "${RUNTIME_SA}" >/dev/null 2>&1 || \
    gcloud iam service-accounts create "${RUNTIME_SA_NAME}" \
      --display-name="Carepoint API (Cloud Functions)"
  for ROLE in roles/datastore.user roles/firebaseauth.admin roles/aiplatform.user; do
    grant "serviceAccount:${RUNTIME_SA}" "${ROLE}"
  done
  # Cloud Functions builds run as the default compute service account.
  BUILD_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
  if gcloud iam service-accounts describe "${BUILD_SA}" >/dev/null 2>&1; then
    grant "serviceAccount:${BUILD_SA}" roles/cloudbuild.builds.builder
  fi
else
  echo "-- 2/5 /api server: skipped (free plan). Re-run with WITH_SERVER=1 after upgrading to Blaze."
fi

echo "-- 3/5 Service account for GitHub deploys: ${DEPLOY_SA}"
gcloud iam service-accounts describe "${DEPLOY_SA}" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "${DEPLOY_SA_NAME}" \
    --display-name="GitHub Actions deployer (no keys)"
for ROLE in roles/firebase.admin roles/serviceusage.serviceUsageConsumer \
            roles/serviceusage.apiKeysViewer; do
  grant "serviceAccount:${DEPLOY_SA}" "${ROLE}"
done
if [ "${WITH_SERVER}" = "1" ]; then
  for ROLE in roles/cloudfunctions.admin roles/run.admin roles/iam.serviceAccountUser \
              roles/artifactregistry.admin roles/cloudbuild.builds.editor; do
    grant "serviceAccount:${DEPLOY_SA}" "${ROLE}"
  done
fi

echo "-- 4/5 Linking GitHub (${GITHUB_REPO}, main branch only) — no keys"
gcloud iam workload-identity-pools describe "${POOL_ID}" --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create "${POOL_ID}" --location=global \
    --display-name="GitHub Actions"
gcloud iam workload-identity-pools providers describe "${PROVIDER_ID}" \
    --location=global --workload-identity-pool="${POOL_ID}" >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc "${PROVIDER_ID}" \
    --location=global --workload-identity-pool="${POOL_ID}" \
    --display-name="Carepoint GitHub repo" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository == '${GITHUB_REPO}' && assertion.ref == 'refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding "${DEPLOY_SA}" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL_ID}/attribute.repository/${GITHUB_REPO}" \
  --quiet >/dev/null
echo "   GitHub can now deploy as ${DEPLOY_SA}"

echo "-- 5/5 Firebase Hosting site"
TOKEN="$(gcloud auth print-access-token)"
STATUS="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer ${TOKEN}" \
  "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT_ID}/sites/${PROJECT_ID}")"
if [ "${STATUS}" != "200" ]; then
  curl -s -X POST -H "Authorization: Bearer ${TOKEN}" -H "Content-Type: application/json" \
    -H "x-goog-user-project: ${PROJECT_ID}" -d '{}' \
    "https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT_ID}/sites?siteId=${PROJECT_ID}" >/dev/null
  echo "   created https://${PROJECT_ID}.web.app"
else
  echo "   already exists: https://${PROJECT_ID}.web.app"
fi

echo
echo "== Done. Values for GitHub (Settings → Secrets and variables → Actions → Variables) =="
echo "GCP_WORKLOAD_IDENTITY_PROVIDER=projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL_ID}/providers/${PROVIDER_ID}"
echo "GCP_DEPLOY_SERVICE_ACCOUNT=${DEPLOY_SA}"
echo "FIREBASE_PROJECT_ID=${PROJECT_ID}"
if [ "${WITH_SERVER}" = "1" ]; then echo "USE_BLAZE=true"; fi
