import type { Express, Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

/** Staff roles (keep in sync with src/types/care.ts). */
export const STAFF_ROLES = ['super_admin', 'care_manager', 'nurse_supervisor', 'finance'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && (STAFF_ROLES as readonly string[]).includes(value);
}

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

async function writeStaffDoc(admin: AdminServices, uid: string, email: string, displayName: string, role: StaffRole) {
  await admin.db.collection('staff').doc(uid).set({
    uid,
    email,
    displayName: displayName.slice(0, 100) || email,
    role,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

async function setRoleClaim(admin: AdminServices, uid: string, role: StaffRole | null) {
  const user = await admin.auth.getUser(uid);
  const claims: Record<string, unknown> = { ...(user.customClaims ?? {}) };
  if (role) claims.role = role;
  else delete claims.role;
  await admin.auth.setCustomUserClaims(uid, claims);
}

export function registerStaffRoutes(app: Express) {
  /**
   * Called by the app after every sign-in.
   * If the signed-in Google account matches SUPER_ADMIN_EMAIL (and is verified),
   * it is made super admin. Otherwise it just reports the current role.
   */
  app.post('/api/auth/bootstrap', async (req: Request, res: Response) => {
    const decoded = await requireUser(req, res);
    if (!decoded) return;
    const admin = getAdmin()!;
    const currentRole = isStaffRole(decoded.role) ? decoded.role : null;
    const ownerEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() || '';
    const email = decoded.email?.toLowerCase() || '';

    if (!ownerEmail || !email || email !== ownerEmail || decoded.email_verified !== true) {
      res.json({ role: currentRole, refreshed: false });
      return;
    }
    if (currentRole === 'super_admin') {
      res.json({ role: currentRole, refreshed: false });
      return;
    }
    try {
      await setRoleClaim(admin, decoded.uid, 'super_admin');
      await writeStaffDoc(admin, decoded.uid, email, String(decoded.name ?? ''), 'super_admin');
      res.json({ role: 'super_admin', refreshed: true });
    } catch (err) {
      console.error('Super admin bootstrap failed:', err);
      res.status(500).json({ error: 'Could not set up the super admin account. Check server credentials.' });
    }
  });

  /** Super admin only: give someone a staff role (or remove it with role = null). */
  app.post('/api/staff/role', async (req: Request, res: Response) => {
    const decoded = await requireUser(req, res);
    if (!decoded) return;
    if (decoded.role !== 'super_admin') {
      res.status(403).json({ error: 'Only the super admin can change staff roles.' });
      return;
    }
    const admin = getAdmin()!;
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawRole = req.body?.role ?? null;
    if (!email || !email.includes('@') || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (rawRole !== null && !isStaffRole(rawRole)) {
      res.status(400).json({ error: 'Unknown role.' });
      return;
    }
    const role: StaffRole | null = rawRole;

    try {
      const target = await admin.auth.getUserByEmail(email).catch(() => null);
      if (!target) {
        res.status(404).json({
          error: 'No Carepoint account uses this email yet. Ask the person to sign in to Carepoint once, then try again.',
        });
        return;
      }
      if (target.uid === decoded.uid && role !== 'super_admin') {
        res.status(400).json({ error: "You can't remove your own super admin role." });
        return;
      }
      await setRoleClaim(admin, target.uid, role);
      if (role) {
        await writeStaffDoc(admin, target.uid, email, target.displayName ?? '', role);
      } else {
        await admin.db.collection('staff').doc(target.uid).delete();
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Staff role change failed:', err);
      res.status(500).json({ error: 'Could not change the role. Please try again.' });
    }
  });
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
    if (!isStaffRole(decoded.role)) {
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
