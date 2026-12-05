import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, handleListenError, OperationType } from '../firebase';
import {
  CareActivity,
  CareCase,
  CareCasePrivateDetails,
  CareRequest,
  CaregiverPreference,
  PlanDuration,
  CareRequestPrivateContact,
  CaseStatus,
  ConditionFlag,
  DailyReport,
  HourlyLog,
  IntakeLevel,
  MoodBehavior,
  OverallCondition,
  PanelId,
  PatientCategory,
  RequestStatus,
  ShiftType,
  VerificationStatus,
  WorkerApplication,
  WorkerPrivateKyc,
  WorkerProfile,
  WorkerType,
} from '../types/care';

const clampStr = (val: string, max: number): string => val.trim().slice(0, max);

const clampNum = (val: number, min: number, max: number): number => {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
};

const sanitizeEmails = (emails: string[]): string[] => {
  const cleaned = emails
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length >= 3 && e.length <= 160 && e.includes('@'));
  return Array.from(new Set(cleaned)).slice(0, 6);
};

const createDocId = (prefix: string): string => {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw}`.slice(0, 120);
};

export async function ensureUserAccount(
  uid: string,
  displayName: string,
  email: string,
  preferredPanel: PanelId = 'general'
): Promise<void> {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', uid), {
        uid,
        displayName: clampStr(displayName || 'Member', 100),
        preferredPanel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', uid, 'private', 'contact'), {
        uid,
        email: clampStr(email, 160),
        phone: '',
        city: 'Dhaka',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export function subscribeVerifiedWorkers(
  onData: (workers: WorkerProfile[]) => void
): Unsubscribe {
  const path = 'workers';
  const q = query(collection(db, path), where('verificationStatus', '==', 'verified'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerProfile, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeAllWorkersAdmin(
  onData: (workers: WorkerProfile[]) => void
): Unsubscribe {
  const path = 'workers';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkerProfile, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeMyWorkerProfile(
  uid: string,
  onData: (profile: WorkerProfile | null) => void
): Unsubscribe {
  const path = `workers/${uid}`;
  return onSnapshot(
    doc(db, 'workers', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData({ id: snap.id, ...(snap.data() as Omit<WorkerProfile, 'id'>) });
      }
    },
    (err) => handleListenError(err, OperationType.GET, path)
  );
}

export async function getWorkerPrivateKyc(uid: string): Promise<WorkerPrivateKyc | null> {
  const path = `workers/${uid}/private/kyc`;
  try {
    const snap = await getDoc(doc(db, 'workers', uid, 'private', 'kyc'));
    return snap.exists() ? (snap.data() as WorkerPrivateKyc) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertWorkerProfile(params: {
  uid: string;
  fullName: string;
  workerType: WorkerType;
  specialty: string;
  experienceYears: number;
  licenseOrCertNo: string;
  serviceAreas: string[];
  shiftTypes: ShiftType[];
  dailyRateBdt: number;
  languages: string;
  bio: string;
  availableForWork: boolean;
  email: string;
  phone: string;
  nidRef: string;
  fullAddress: string;
  isNew: boolean;
}): Promise<void> {
  const path = `workers/${params.uid}`;
  try {
    const areas = params.serviceAreas.map((a) => clampStr(a, 60)).filter((a) => a.length >= 2).slice(0, 8);
    const shifts = params.shiftTypes.slice(0, 4);
    const batch = writeBatch(db);
    const workerRef = doc(db, 'workers', params.uid);
    const kycRef = doc(db, 'workers', params.uid, 'private', 'kyc');

    if (params.isNew) {
      batch.set(workerRef, {
        uid: params.uid,
        fullName: clampStr(params.fullName, 100),
        workerType: params.workerType,
        specialty: clampStr(params.specialty, 120),
        experienceYears: clampNum(params.experienceYears, 0, 60),
        licenseOrCertNo: clampStr(params.licenseOrCertNo, 60),
        serviceAreas: areas.length > 0 ? areas : ['Gulshan, Dhaka'],
        shiftTypes: shifts.length > 0 ? shifts : ['12h_day'],
        dailyRateBdt: clampNum(params.dailyRateBdt, 300, 50000),
        languages: clampStr(params.languages || 'Bangla', 100),
        bio: clampStr(params.bio, 600),
        verificationStatus: 'pending',
        availableForWork: params.availableForWork,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(kycRef, {
        uid: params.uid,
        email: clampStr(params.email, 160),
        phone: clampStr(params.phone, 30),
        nidRef: clampStr(params.nidRef, 40),
        fullAddress: clampStr(params.fullAddress, 240),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(workerRef, {
        fullName: clampStr(params.fullName, 100),
        workerType: params.workerType,
        specialty: clampStr(params.specialty, 120),
        experienceYears: clampNum(params.experienceYears, 0, 60),
        licenseOrCertNo: clampStr(params.licenseOrCertNo, 60),
        serviceAreas: areas.length > 0 ? areas : ['Gulshan, Dhaka'],
        shiftTypes: shifts.length > 0 ? shifts : ['12h_day'],
        dailyRateBdt: clampNum(params.dailyRateBdt, 300, 50000),
        languages: clampStr(params.languages || 'Bangla', 100),
        bio: clampStr(params.bio, 600),
        availableForWork: params.availableForWork,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        kycRef,
        {
          uid: params.uid,
          email: clampStr(params.email, 160),
          phone: clampStr(params.phone, 30),
          nidRef: clampStr(params.nidRef, 40),
          fullAddress: clampStr(params.fullAddress, 240),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminUpdateWorkerVerification(
  workerId: string,
  verificationStatus: VerificationStatus,
  dailyRateBdt?: number
): Promise<void> {
  const path = `workers/${workerId}`;
  try {
    const payload: Record<string, unknown> = {
      verificationStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof dailyRateBdt === 'number') {
      payload.dailyRateBdt = clampNum(dailyRateBdt, 300, 50000);
    }
    await updateDoc(doc(db, 'workers', workerId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createCareRequest(params: {
  clientUid: string;
  clientFirstName: string;
  patientCategory: PatientCategory;
  patientAgeLabel: string;
  careNeeds: string;
  requiredWorkerType: WorkerType | 'either';
  cityArea: string;
  shiftType: ShiftType;
  budgetBdt: number;
  preferredWorkerId: string;
  contactPhone: string;
  streetAddress: string;
  familyEmails: string[];
  /** Booking-form details (optional; the older quick form leaves them empty). */
  careType?: string;
  planDuration?: PlanDuration | '';
  startDate?: string;
  caregiverPreference?: CaregiverPreference;
}): Promise<string> {
  const requestId = createDocId('req');
  const path = `careRequests/${requestId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'careRequests', requestId), {
      clientUid: params.clientUid,
      clientFirstName: clampStr(params.clientFirstName || 'Client', 60),
      patientCategory: params.patientCategory,
      patientAgeLabel: clampStr(params.patientAgeLabel, 40),
      careNeeds: clampStr(params.careNeeds, 500),
      requiredWorkerType: params.requiredWorkerType,
      cityArea: clampStr(params.cityArea, 100),
      shiftType: params.shiftType,
      // 0 means "price confirmed by Carepoint" (booking form).
      budgetBdt: params.budgetBdt === 0 ? 0 : clampNum(params.budgetBdt, 300, 50000),
      careType: clampStr(params.careType ?? '', 40),
      planDuration: params.planDuration ?? '',
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(params.startDate ?? '') ? params.startDate : '',
      caregiverPreference: params.caregiverPreference ?? 'any',
      preferredWorkerId: clampStr(params.preferredWorkerId, 128),
      assignedWorkerId: '',
      patientName: '',
      status: 'open' as RequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'careRequests', requestId, 'private', 'contact'), {
      clientUid: params.clientUid,
      contactPhone: clampStr(params.contactPhone, 30),
      streetAddress: clampStr(params.streetAddress, 240),
      familyEmails: sanitizeEmails(params.familyEmails),
      doctorContact: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return requestId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeOpenCareRequests(
  onData: (requests: CareRequest[]) => void
): Unsubscribe {
  const path = 'careRequests';
  const q = query(collection(db, path), where('status', '==', 'open'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CareRequest, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeMyCareRequests(
  clientUid: string,
  onData: (requests: CareRequest[]) => void
): Unsubscribe {
  const path = 'careRequests';
  const q = query(collection(db, path), where('clientUid', '==', clientUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CareRequest, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeAllCareRequestsAdmin(
  onData: (requests: CareRequest[]) => void
): Unsubscribe {
  const path = 'careRequests';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CareRequest, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export async function getCareRequestPrivateContact(
  requestId: string
): Promise<CareRequestPrivateContact | null> {
  const path = `careRequests/${requestId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'careRequests', requestId, 'private', 'contact'));
    return snap.exists() ? (snap.data() as CareRequestPrivateContact) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function submitWorkerApplication(params: {
  request: CareRequest;
  worker: WorkerProfile;
  proposedRateBdt: number;
  pitchNote: string;
}): Promise<void> {
  const path = `careRequests/${params.request.id}/applications/${params.worker.uid}`;
  try {
    await setDoc(doc(db, 'careRequests', params.request.id, 'applications', params.worker.uid), {
      requestId: params.request.id,
      clientUid: params.request.clientUid,
      workerUid: params.worker.uid,
      workerName: clampStr(params.worker.fullName, 100),
      workerType: params.worker.workerType,
      proposedRateBdt: clampNum(params.proposedRateBdt, 300, 50000),
      pitchNote: clampStr(params.pitchNote, 300),
      status: 'submitted',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeRequestApplicationsForClient(
  requestId: string,
  clientUid: string,
  onData: (apps: WorkerApplication[]) => void
): Unsubscribe {
  const path = `careRequests/${requestId}/applications`;
  const q = query(collection(db, 'careRequests', requestId, 'applications'), where('clientUid', '==', clientUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WorkerApplication, 'id'>),
      }));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeRequestApplicationsAdmin(
  requestId: string,
  onData: (apps: WorkerApplication[]) => void
): Unsubscribe {
  const path = `careRequests/${requestId}/applications`;
  return onSnapshot(
    collection(db, 'careRequests', requestId, 'applications'),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WorkerApplication, 'id'>),
      }));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export async function checkWorkerAppliedToRequest(
  requestId: string,
  workerUid: string
): Promise<WorkerApplication | null> {
  const path = `careRequests/${requestId}/applications/${workerUid}`;
  try {
    const snap = await getDoc(doc(db, 'careRequests', requestId, 'applications', workerUid));
    return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<WorkerApplication, 'id'>) }) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * Client chooses a verified worker for their request. Care does NOT start yet:
 * the request waits for a Carepoint care manager to approve it (status 'pending_approval').
 */
export async function chooseWorkerForRequest(params: {
  request: CareRequest;
  workerUid: string;
  patientName: string;
  doctorContact: string;
  applicationId?: string;
}): Promise<void> {
  const path = `careRequests/${params.request.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'careRequests', params.request.id), {
      assignedWorkerId: params.workerUid,
      patientName: clampStr(params.patientName || `${params.request.clientFirstName}'s Family Member`, 100),
      status: 'pending_approval' as RequestStatus,
      updatedAt: serverTimestamp(),
    });
    if (params.applicationId) {
      batch.update(
        doc(db, 'careRequests', params.request.id, 'applications', params.applicationId),
        { status: 'accepted' }
      );
    }
    batch.update(doc(db, 'careRequests', params.request.id, 'private', 'contact'), {
      doctorContact: clampStr(params.doctorContact, 140),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Staff: send a request back to 'open' so the client (or staff) can choose another worker. */
export async function sendBackRequest(request: CareRequest): Promise<void> {
  const path = `careRequests/${request.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'careRequests', request.id), {
      assignedWorkerId: '',
      status: 'open' as RequestStatus,
      updatedAt: serverTimestamp(),
    });
    if (request.assignedWorkerId) {
      const appRef = doc(db, 'careRequests', request.id, 'applications', request.assignedWorkerId);
      const appSnap = await getDoc(appRef);
      if (appSnap.exists()) batch.update(appRef, { status: 'submitted' });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** Staff only: approve/assign a worker and start the care case. */
export async function assignWorkerAndLaunchCase(params: {
  request: CareRequest;
  worker: WorkerProfile;
  patientName: string;
  doctorContact?: string;
  applicationId?: string;
}): Promise<string> {
  const caseId = createDocId('case');
  const path = `careCases/${caseId}`;
  try {
    const privateContact = await getCareRequestPrivateContact(params.request.id);
    const familyEmails = sanitizeEmails(privateContact?.familyEmails ?? []);
    const patientName = clampStr(
      params.patientName ||
        params.request.patientName ||
        `${params.request.clientFirstName}'s Family Member`,
      100
    );
    const batch = writeBatch(db);

    batch.update(doc(db, 'careRequests', params.request.id), {
      assignedWorkerId: params.worker.uid,
      patientName,
      status: 'assigned' as RequestStatus,
      updatedAt: serverTimestamp(),
    });

    if (params.applicationId) {
      batch.update(
        doc(db, 'careRequests', params.request.id, 'applications', params.applicationId),
        { status: 'accepted' }
      );
    }

    batch.set(doc(db, 'careCases', caseId), {
      requestId: params.request.id,
      clientUid: params.request.clientUid,
      clientName: clampStr(params.request.clientFirstName, 100),
      patientName,
      patientAgeLabel: clampStr(params.request.patientAgeLabel, 40),
      patientCategory: params.request.patientCategory,
      cityArea: clampStr(params.request.cityArea, 100),
      careSummary: clampStr(params.request.careNeeds, 500),
      shiftType: params.request.shiftType,
      assignedWorkerId: params.worker.uid,
      assignedWorkerName: clampStr(params.worker.fullName, 100),
      assignedWorkerType: params.worker.workerType,
      familyEmails,
      status: 'active' as CaseStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'careCases', caseId, 'private', 'details'), {
      clientUid: params.request.clientUid,
      emergencyPhone: clampStr(privateContact?.contactPhone || '+8801700000000', 30),
      streetAddress: clampStr(privateContact?.streetAddress || params.request.cityArea, 240),
      doctorContact: clampStr(params.doctorContact || privateContact?.doctorContact || '', 140),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return caseId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function cancelCareRequest(requestId: string): Promise<void> {
  const path = `careRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'careRequests', requestId), {
      status: 'cancelled',
      assignedWorkerId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeFamilyCareCases(
  uid: string,
  email: string,
  onData: (cases: CareCase[]) => void
): Unsubscribe {
  const path = 'careCases';
  const byOwner = new Map<string, CareCase>();
  const byFamily = new Map<string, CareCase>();

  const emitMerged = () => {
    const merged = new Map<string, CareCase>();
    byOwner.forEach((v, k) => merged.set(k, v));
    byFamily.forEach((v, k) => merged.set(k, v));
    const list = Array.from(merged.values()).sort(
      (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0)
    );
    onData(list);
  };

  const unsub1 = onSnapshot(
    query(collection(db, path), where('clientUid', '==', uid)),
    (snap) => {
      byOwner.clear();
      snap.docs.forEach((d) =>
        byOwner.set(d.id, { id: d.id, ...(d.data() as Omit<CareCase, 'id'>) })
      );
      emitMerged();
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );

  let unsub2: Unsubscribe = () => {};
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail) {
    unsub2 = onSnapshot(
      query(collection(db, path), where('familyEmails', 'array-contains', normalizedEmail)),
      (snap) => {
        byFamily.clear();
        snap.docs.forEach((d) =>
          byFamily.set(d.id, { id: d.id, ...(d.data() as Omit<CareCase, 'id'>) })
        );
        emitMerged();
      },
      (err) => handleListenError(err, OperationType.LIST, path)
    );
  }

  return () => {
    unsub1();
    unsub2();
  };
}

export function subscribeWorkerCareCases(
  workerUid: string,
  onData: (cases: CareCase[]) => void
): Unsubscribe {
  const path = 'careCases';
  const q = query(collection(db, path), where('assignedWorkerId', '==', workerUid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CareCase, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeAllCareCasesAdmin(
  onData: (cases: CareCase[]) => void
): Unsubscribe {
  const path = 'careCases';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CareCase, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export async function getCareCasePrivateDetails(
  caseId: string
): Promise<CareCasePrivateDetails | null> {
  const path = `careCases/${caseId}/private/details`;
  try {
    const snap = await getDoc(doc(db, 'careCases', caseId, 'private', 'details'));
    return snap.exists() ? (snap.data() as CareCasePrivateDetails) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updateCaseStatus(caseId: string, status: CaseStatus): Promise<void> {
  const path = `careCases/${caseId}`;
  try {
    await updateDoc(doc(db, 'careCases', caseId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncCaseFamilyEmails(
  careCase: CareCase,
  rawEmails: string[]
): Promise<void> {
  const path = `careCases/${careCase.id}`;
  try {
    const emails = sanitizeEmails(rawEmails);
    const batch = writeBatch(db);
    batch.update(doc(db, 'careCases', careCase.id), {
      familyEmails: emails,
      updatedAt: serverTimestamp(),
    });

    const logsSnap = await getDocs(
      query(collection(db, 'careCases', careCase.id, 'hourlyLogs'), where('clientUid', '==', careCase.clientUid))
    );
    logsSnap.docs.forEach((d) => {
      batch.update(d.ref, { familyEmails: emails });
    });

    const reportsSnap = await getDocs(
      query(collection(db, 'careCases', careCase.id, 'dailyReports'), where('clientUid', '==', careCase.clientUid))
    );
    reportsSnap.docs.forEach((d) => {
      batch.update(d.ref, { familyEmails: emails });
    });

    const attendanceSnap = await getDocs(
      query(collection(db, 'careCases', careCase.id, 'attendance'), where('clientUid', '==', careCase.clientUid))
    );
    attendanceSnap.docs.forEach((d) => {
      batch.update(d.ref, { familyEmails: emails });
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createHourlyLog(params: {
  careCase: CareCase;
  workerUid: string;
  workerName: string;
  logDate: string;
  hourSlot: string;
  bloodPressure: string;
  pulseBpm: number;
  tempF: number;
  spo2: number;
  bloodSugarMmol: string;
  medicationGiven: string;
  mealHydration: string;
  moodMobility: string;
  notes: string;
  conditionFlag: ConditionFlag;
  /** What the worker did this hour (short title shown to the family). */
  activity?: string;
}): Promise<void> {
  const logId = createDocId('hlog');
  // 0 means "not measured this hour".
  const vital = (value: number, min: number, max: number) =>
    !value || !Number.isFinite(value) ? 0 : clampNum(value, min, max);
  const path = `careCases/${params.careCase.id}/hourlyLogs/${logId}`;
  try {
    await setDoc(doc(db, 'careCases', params.careCase.id, 'hourlyLogs', logId), {
      caseId: params.careCase.id,
      clientUid: params.careCase.clientUid,
      assignedWorkerId: params.careCase.assignedWorkerId,
      familyEmails: params.careCase.familyEmails,
      workerUid: params.workerUid,
      workerName: clampStr(params.workerName, 100),
      logDate: clampStr(params.logDate, 10),
      hourSlot: clampStr(params.hourSlot, 20),
      bloodPressure: clampStr(params.bloodPressure, 24),
      pulseBpm: vital(params.pulseBpm, 20, 250),
      tempF: vital(params.tempF, 90, 112),
      spo2: vital(params.spo2, 50, 100),
      bloodSugarMmol: clampStr(params.bloodSugarMmol, 20),
      medicationGiven: clampStr(params.medicationGiven, 200),
      mealHydration: clampStr(params.mealHydration, 200),
      moodMobility: clampStr(params.moodMobility, 140),
      notes: clampStr(params.notes, 500),
      conditionFlag: params.conditionFlag,
      activity: clampStr(params.activity ?? '', 60),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createDailyReport(params: {
  careCase: CareCase;
  workerUid: string;
  workerName: string;
  reportDate: string;
  overallCondition: OverallCondition;
  daySummary: string;
  medicationsSummary: string;
  sleepAppetite: string;
  nextShiftNotes: string;
  doctorEscalation: boolean;
  moodBehavior: MoodBehavior;
  foodWaterIntake: IntakeLevel;
  incident: boolean;
  incidentDetails: string;
  activities: CareActivity[];
  activitiesOther: string;
}): Promise<void> {
  const reportId = createDocId('rep');
  const path = `careCases/${params.careCase.id}/dailyReports/${reportId}`;
  try {
    await setDoc(doc(db, 'careCases', params.careCase.id, 'dailyReports', reportId), {
      caseId: params.careCase.id,
      clientUid: params.careCase.clientUid,
      assignedWorkerId: params.careCase.assignedWorkerId,
      familyEmails: params.careCase.familyEmails,
      workerUid: params.workerUid,
      workerName: clampStr(params.workerName, 100),
      reportDate: clampStr(params.reportDate, 10),
      overallCondition: params.overallCondition,
      daySummary: clampStr(params.daySummary, 1000),
      medicationsSummary: clampStr(params.medicationsSummary, 400),
      sleepAppetite: clampStr(params.sleepAppetite, 300),
      nextShiftNotes: clampStr(params.nextShiftNotes, 400),
      doctorEscalation: Boolean(params.doctorEscalation),
      moodBehavior: params.moodBehavior,
      foodWaterIntake: params.foodWaterIntake,
      incident: Boolean(params.incident),
      incidentDetails: params.incident ? clampStr(params.incidentDetails, 400) : '',
      activities: Array.from(new Set(params.activities)).slice(0, 8),
      activitiesOther: clampStr(params.activitiesOther, 200),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeCaseHourlyLogs(
  careCase: CareCase,
  viewer: { uid: string; email: string; isAdmin: boolean },
  onData: (logs: HourlyLog[]) => void
): Unsubscribe {
  const path = `careCases/${careCase.id}/hourlyLogs`;
  const col = collection(db, 'careCases', careCase.id, 'hourlyLogs');
  let q = query(col, where('clientUid', '==', viewer.uid));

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
        .map((d) => ({ id: d.id, ...(d.data() as Omit<HourlyLog, 'id'>) }))
        .sort((a, b) => {
          const dateCmp = b.logDate.localeCompare(a.logDate);
          if (dateCmp !== 0) return dateCmp;
          return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
        });
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}

export function subscribeCaseDailyReports(
  careCase: CareCase,
  viewer: { uid: string; email: string; isAdmin: boolean },
  onData: (reports: DailyReport[]) => void
): Unsubscribe {
  const path = `careCases/${careCase.id}/dailyReports`;
  const col = collection(db, 'careCases', careCase.id, 'dailyReports');
  let q = query(col, where('clientUid', '==', viewer.uid));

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
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DailyReport, 'id'>) }))
        .sort((a, b) => {
          const dateCmp = b.reportDate.localeCompare(a.reportDate);
          if (dateCmp !== 0) return dateCmp;
          return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
        });
      onData(items);
    },
    (err) => handleListenError(err, OperationType.LIST, path)
  );
}
