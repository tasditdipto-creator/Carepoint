import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, handleListenError, OperationType } from '../firebase';
import { STAFF_ROLES, StaffInvite, StaffMember, StaffRole } from '../types/care';

/**
 * Staff roles live in `staff/{uid}` documents (no server needed, works on the free plan).
 * - The super admin invites someone by email → `staffInvites/{email}`.
 * - When that person signs in with the same (verified) Google email, the app turns the
 *   invite into their `staff/{uid}` document. The security rules check every step.
 */

function asStaffRole(value: unknown): StaffRole | null {
  return typeof value === 'string' && (STAFF_ROLES as string[]).includes(value)
    ? (value as StaffRole)
    : null;
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** The signed-in person's staff role, or null if they are not staff. */
export async function readStaffRole(uid: string): Promise<StaffRole | null> {
  const snap = await getDoc(doc(db, 'staff', uid));
  return snap.exists() ? asStaffRole(snap.get('role')) : null;
}

/** If the super admin invited this person's email, accept the invite now. */
async function acceptStaffInvite(user: User): Promise<StaffRole | null> {
  const email = user.email ? normalizeEmail(user.email) : '';
  if (!email || !user.emailVerified) return null;
  const inviteRef = doc(db, 'staffInvites', email);
  const invite = await getDoc(inviteRef);
  if (!invite.exists()) return null;
  const role = asStaffRole(invite.get('role'));
  if (!role) return null;

  const batch = writeBatch(db);
  batch.set(doc(db, 'staff', user.uid), {
    uid: user.uid,
    email,
    displayName: (user.displayName || email).slice(0, 100),
    role,
    updatedAt: serverTimestamp(),
  });
  batch.delete(inviteRef);
  await batch.commit();
  return role;
}

/** Works out the staff role after sign-in, accepting a pending invite if there is one. */
export async function resolveStaffRole(user: User): Promise<StaffRole | null> {
  try {
    const current = await readStaffRole(user.uid);
    if (current) return current;
    return await acceptStaffInvite(user);
  } catch (err) {
    console.warn('Could not check staff role.', err);
    return null;
  }
}

/** Live updates of the signed-in person's own role (so changes apply without signing out). */
export function subscribeMyStaffRole(
  uid: string,
  onData: (role: StaffRole | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'staff', uid),
    (snap) => onData(snap.exists() ? asStaffRole(snap.get('role')) : null),
    () => onData(null)
  );
}

/** Super admin: invite a person by email to a staff role. */
export async function inviteStaff(inviterUid: string, email: string, role: StaffRole): Promise<void> {
  const clean = normalizeEmail(email);
  const path = `staffInvites/${clean}`;
  try {
    await setDoc(doc(db, 'staffInvites', clean), {
      email: clean,
      role,
      invitedBy: inviterUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/** Super admin: cancel an invite that hasn't been accepted yet. */
export async function cancelStaffInvite(email: string): Promise<void> {
  const path = `staffInvites/${email}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Super admin: change another staff member's role. */
export async function changeStaffRole(uid: string, role: StaffRole): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await updateDoc(doc(db, 'staff', uid), { role, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Super admin: remove another person's staff access. */
export async function removeStaff(uid: string): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await deleteDoc(doc(db, 'staff', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Super admin: live list of staff. */
export function subscribeStaff(onData: (staff: StaffMember[]) => void): Unsubscribe {
  const path = 'staff';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) }))
        .sort((a, b) => a.email.localeCompare(b.email));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

/** Super admin: live list of invites not yet accepted. */
export function subscribeStaffInvites(onData: (invites: StaffInvite[]) => void): Unsubscribe {
  const path = 'staffInvites';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInvite, 'id'>) }))
        .sort((a, b) => a.email.localeCompare(b.email));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}
