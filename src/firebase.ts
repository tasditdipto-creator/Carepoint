import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

/**
 * Firebase web settings come from environment variables (see `.env.example`).
 * These values are not secret (every Firebase web app ships them to the browser),
 * but keeping them out of the code lets each environment use its own project.
 */
const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** True when the required Firebase settings are present. */
export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

// When settings are missing we still initialise with placeholders so the public
// pages render; App.tsx shows a "Firebase is not configured" notice instead of crashing.
const app = initializeApp(
  firebaseConfigured
    ? firebaseConfig
    : { apiKey: 'not-configured', projectId: 'not-configured', appId: 'not-configured' }
);

const databaseId = env.VITE_FIREBASE_DATABASE_ID?.trim();
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function buildErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

/** Name of the browser event used to show a friendly error banner (see App.tsx). */
export const DATA_ERROR_EVENT = 'carepoint:data-error';

/** Turns any thrown value into a short message a family or worker can understand. */
export function friendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let message = raw;
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') message = parsed.error;
  } catch {
    // not JSON — keep the raw message
  }
  const lower = message.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return "You don't have permission to see or change this. If you think this is a mistake, contact Carepoint support.";
  }
  if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Connection problem. Please check your internet and try again.';
  }
  if (lower.includes('not-configured') || lower.includes('api-key')) {
    return 'Carepoint is not connected to its database yet. Please contact the site owner.';
  }
  return 'Something went wrong. Please try again in a moment.';
}

/** Shows a friendly error banner without crashing the page. */
export function reportDataError(error: unknown): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<string>(DATA_ERROR_EVENT, { detail: friendlyErrorMessage(error) })
  );
}

/**
 * For live listeners (onSnapshot): log the details for developers and show a
 * friendly banner. Never throws, because a throw inside a listener callback
 * becomes an uncaught error that nothing can handle.
 */
export function handleListenError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo = buildErrorInfo(error, operationType, path);
  console.error('Firestore listen error: ', JSON.stringify(errInfo));
  reportDataError(error);
}

/** For awaited reads/writes: log the details and re-throw so the caller can react. */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
