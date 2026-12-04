import { onRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { createApiApp } from './app.js';

// Mumbai: the closest Google Cloud region to Bangladesh (same as the database).
setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

/**
 * The /api server. Firebase Hosting sends every /api/** request here.
 * Runs as its own service account (created by scripts/setup-google-cloud.sh) with only the
 * permissions it needs: Firestore, Firebase Auth (staff roles) and Vertex AI (Gemini).
 */
export const api = onRequest(
  {
    memory: '512MiB',
    timeoutSeconds: 60,
    concurrency: 40,
    serviceAccount: 'carepoint-functions@',
  },
  createApiApp()
);
