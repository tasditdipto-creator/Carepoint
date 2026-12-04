import type { Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

interface AdminServices {
  auth: Auth;
  db: Firestore;
}

let cached: AdminServices | null | undefined;

/**
 * Firebase Admin SDK, used only on the server.
 * Credentials come automatically on Google Cloud, or from
 * GOOGLE_APPLICATION_CREDENTIALS (a service-account file) when running locally.
 * Returns null when the server isn't configured, so callers can answer with a clear message.
 */
export function getAdmin(): AdminServices | null {
  if (cached !== undefined) return cached;
  // On Cloud Functions the project is provided automatically (GCLOUD_PROJECT).
  // For local development set FIREBASE_PROJECT_ID in .env.
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.GCLOUD_PROJECT?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    '';
  if (!projectId) {
    cached = null;
    return cached;
  }
  const app = getApps()[0] ?? initializeApp({ projectId });
  // Optional named database. (Names starting with FIREBASE_ are reserved on Cloud Functions.)
  const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim();
  cached = {
    auth: getAuth(app),
    db: databaseId ? getFirestore(app, databaseId) : getFirestore(app),
  };
  return cached;
}

/** Sends a JSON error and returns null when the request has no valid sign-in token. */
export async function requireUser(req: Request, res: Response): Promise<DecodedIdToken | null> {
  const admin = getAdmin();
  if (!admin) {
    res.status(503).json({ error: 'The server is not connected to Firebase yet (FIREBASE_PROJECT_ID missing).' });
    return null;
  }
  const header = req.header('authorization') || '';
  const match = header.match(/^Bearer (.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Please sign in first.' });
    return null;
  }
  try {
    return await admin.auth.verifyIdToken(match[1]);
  } catch {
    res.status(401).json({ error: 'Your sign-in has expired. Please sign in again.' });
    return null;
  }
}

/** Today's date in Bangladesh as YYYY-MM-DD. */
export function dhakaDateIso(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * AI Care Assistant guard: signed-in user who is staff or has an active care case
 * (as the client or an invited family member), within the daily limit.
 * Sends the error response itself and returns false when the request must stop.
 */
export async function checkAiAccess(req: Request, res: Response): Promise<boolean> {
  const decoded = await requireUser(req, res);
  if (!decoded) return false;
  const admin = getAdmin()!;

  try {
    // Staff (any role in staff/{uid}) can always use it.
    const isStaff = (await admin.db.collection('staff').doc(decoded.uid).get()).exists;
    if (!isStaff) {
      const cases = admin.db.collection('careCases');
      const own = await cases.where('clientUid', '==', decoded.uid).limit(20).get();
      let hasActive = own.docs.some((d) => d.get('status') === 'active');
      const email = decoded.email?.toLowerCase();
      if (!hasActive && email && decoded.email_verified === true) {
        const shared = await cases.where('familyEmails', 'array-contains', email).limit(20).get();
        hasActive = shared.docs.some((d) => d.get('status') === 'active');
      }
      if (!hasActive) {
        res.status(403).json({
          error: 'The AI Care Assistant unlocks once your family has an active Carepoint care case.',
        });
        return false;
      }
    }

    const limit = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 10);
    const usageRef = admin.db.collection('aiUsage').doc(`${decoded.uid}_${dhakaDateIso()}`);
    const allowed = await admin.db.runTransaction(async (tx) => {
      const snap = await tx.get(usageRef);
      const count = (snap.exists ? Number(snap.get('count')) : 0) || 0;
      if (count >= limit) return false;
      tx.set(
        usageRef,
        { uid: decoded.uid, date: dhakaDateIso(), count: count + 1, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      return true;
    });
    if (!allowed) {
      res.status(429).json({
        error: `You've used today's ${limit} AI questions. Please try again tomorrow.`,
      });
      return false;
    }
    return true;
  } catch (err) {
    console.error('AI access check failed:', err);
    res.status(500).json({ error: 'Could not check your access right now. Please try again.' });
    return false;
  }
}
