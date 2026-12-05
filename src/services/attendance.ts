import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, handleListenError, OperationType } from '../firebase';
import { Attendance, CareCase } from '../types/care';

/**
 * Shift attendance: `careCases/{caseId}/attendance/{shiftDate}`.
 * - Check in: the assigned worker, once per shift date (today, Bangladesh time).
 * - Check out: the same worker, once.
 * The times are set by the server, so nobody can type in a different time.
 * Families (client + invited family emails) can read it; the security rules check every step.
 */

export async function checkIn(params: {
  careCase: CareCase;
  workerUid: string;
  workerName: string;
  shiftDate: string;
}): Promise<void> {
  const { careCase } = params;
  const path = `careCases/${careCase.id}/attendance/${params.shiftDate}`;
  try {
    await setDoc(doc(db, 'careCases', careCase.id, 'attendance', params.shiftDate), {
      caseId: careCase.id,
      clientUid: careCase.clientUid,
      assignedWorkerId: careCase.assignedWorkerId,
      familyEmails: careCase.familyEmails,
      workerUid: params.workerUid,
      workerName: params.workerName.trim().slice(0, 100),
      shiftDate: params.shiftDate,
      checkInAt: serverTimestamp(),
      checkOutAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function checkOut(careCase: CareCase, attendance: Attendance): Promise<void> {
  const path = `careCases/${careCase.id}/attendance/${attendance.id}`;
  try {
    await updateDoc(doc(db, 'careCases', careCase.id, 'attendance', attendance.id), {
      checkOutAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Live attendance for a case, newest shift first. Works for staff, the worker and the family. */
export function subscribeCaseAttendance(
  careCase: CareCase,
  viewer: { uid: string; email: string; isAdmin: boolean },
  onData: (items: Attendance[]) => void
): Unsubscribe {
  const path = `careCases/${careCase.id}/attendance`;
  const col = collection(db, 'careCases', careCase.id, 'attendance');
  let q;
  if (viewer.isAdmin) {
    q = query(col);
  } else if (careCase.assignedWorkerId === viewer.uid) {
    q = query(col, where('assignedWorkerId', '==', viewer.uid));
  } else if (careCase.clientUid === viewer.uid) {
    q = query(col, where('clientUid', '==', viewer.uid));
  } else {
    q = query(col, where('familyEmails', 'array-contains', viewer.email.trim().toLowerCase()));
  }
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data({ serverTimestamps: 'estimate' }) as Omit<Attendance, 'id'>),
        }))
        .sort((a, b) => b.shiftDate.localeCompare(a.shiftDate));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}
