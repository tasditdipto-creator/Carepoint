import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, handleListenError, OperationType } from '../firebase';
import { WorkerInvite, WorkerType } from '../types/care';

/**
 * Nurse / caregiver invites, stored in `workerInvites/{email}` (works on the free plan).
 * - The super admin invites someone by their Gmail address.
 * - When that person signs in with the same Google account, Carepoint knows they are a worker
 *   and shows them only the Worker Portal.
 * - The invite is removed once they save their profile. The security rules check every step.
 */

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function toInvite(id: string, data: Record<string, unknown>): WorkerInvite | null {
  const workerType = data.workerType;
  if (workerType !== 'nurse' && workerType !== 'caregiver') return null;
  return { id, ...(data as Omit<WorkerInvite, 'id'>), workerType };
}

/** Super admin: invite a nurse or caregiver by email. */
export async function inviteWorker(
  inviterUid: string,
  email: string,
  fullName: string,
  workerType: WorkerType
): Promise<void> {
  const clean = normalizeEmail(email);
  const path = `workerInvites/${clean}`;
  try {
    await setDoc(doc(db, 'workerInvites', clean), {
      email: clean,
      fullName: fullName.trim().slice(0, 100),
      workerType,
      invitedBy: inviterUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/** Super admin: cancel an invite that hasn't been used yet. */
export async function cancelWorkerInvite(email: string): Promise<void> {
  const path = `workerInvites/${email}`;
  try {
    await deleteDoc(doc(db, 'workerInvites', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Super admin: live list of invites not used yet. */
export function subscribeWorkerInvites(onData: (invites: WorkerInvite[]) => void): Unsubscribe {
  const path = 'workerInvites';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => toInvite(d.id, d.data()))
        .filter((x): x is WorkerInvite => x !== null)
        .sort((a, b) => a.email.localeCompare(b.email));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

/**
 * The signed-in person's own invite (null if there is none).
 * Never shows an error: someone without an invite simply gets null.
 */
export function subscribeMyWorkerInvite(
  email: string,
  onData: (invite: WorkerInvite | null) => void
): Unsubscribe {
  const clean = normalizeEmail(email);
  if (!clean) {
    onData(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'workerInvites', clean),
    (snap) => onData(snap.exists() ? toInvite(snap.id, snap.data()) : null),
    () => onData(null)
  );
}

/** The invited person removes their own invite after saving their profile. */
export async function removeMyWorkerInvite(email: string): Promise<void> {
  const clean = normalizeEmail(email);
  if (!clean) return;
  try {
    await deleteDoc(doc(db, 'workerInvites', clean));
  } catch (err) {
    // Not important for the worker: the super admin can still cancel it later.
    console.warn('Could not remove the used worker invite.', err);
  }
}
