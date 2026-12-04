import { User } from 'firebase/auth';
import { collection, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db, handleListenError, OperationType } from '../firebase';
import { STAFF_ROLES, StaffMember, StaffRole } from '../types/care';

function asStaffRole(value: unknown): StaffRole | null {
  return typeof value === 'string' && (STAFF_ROLES as string[]).includes(value)
    ? (value as StaffRole)
    : null;
}

/** Reads the staff role from the user's sign-in token (custom claim `role`). */
export async function readStaffRole(user: User, forceRefresh = false): Promise<StaffRole | null> {
  const result = await user.getIdTokenResult(forceRefresh);
  return asStaffRole(result.claims.role);
}

async function postWithToken<T>(user: User, url: string, body: unknown): Promise<T> {
  const token = await user.getIdToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

/**
 * Works out the signed-in user's staff role.
 * The server may promote the owner (SUPER_ADMIN_EMAIL) to super admin on first sign-in;
 * if it does, we refresh the token so the new role takes effect immediately.
 * If the server can't be reached, we fall back to whatever role the token already has.
 */
export async function resolveStaffRole(user: User): Promise<StaffRole | null> {
  // Force-refresh once per sign-in so role changes made by a super admin apply quickly.
  const current = await readStaffRole(user, true);
  try {
    const data = await postWithToken<{ role: string | null; refreshed?: boolean }>(
      user,
      '/api/auth/bootstrap',
      {}
    );
    if (data.refreshed) return readStaffRole(user, true);
    return asStaffRole(data.role) ?? current;
  } catch (err) {
    console.warn('Role check with server failed; using token role.', err);
    return current;
  }
}

/** Super admin only: give a person a staff role, or remove it (role = null). */
export async function setStaffRole(
  user: User,
  email: string,
  role: StaffRole | null
): Promise<void> {
  await postWithToken(user, '/api/staff/role', { email: email.trim().toLowerCase(), role });
}

/** Super admin only: live list of Carepoint staff. */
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
