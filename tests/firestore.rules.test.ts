/**
 * Carepoint Firestore security-rules tests.
 * Run: npm run test:rules   (starts the Firestore emulator, then runs these tests)
 *
 * Covers the original 12 "dirty dozen" attacks from security_spec.md plus the
 * Phase 0 changes (staff roles, approval step, privacy fixes) and Phase 1 invites.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const VERIFIED = (email: string) => ({ email, email_verified: true });

// People in the tests
const CLIENT = 'client_1';
const CLIENT_EMAIL = 'client1@example.com';
const FAMILY_EMAIL = 'sister@example.com';
const WORKER = 'worker_1'; // verified
const WORKER_B = 'worker_2'; // verified
const PENDING_WORKER = 'worker_pending';
const STRANGER = 'stranger_1';
const SUPER = 'owner_1';
const MANAGER = 'manager_1';

function db(uid: string | null, token: Record<string, unknown> = {}): Firestore {
  if (!uid) return env.unauthenticatedContext().firestore() as unknown as Firestore;
  return env.authenticatedContext(uid, token).firestore() as unknown as Firestore;
}
const clientDb = () => db(CLIENT, VERIFIED(CLIENT_EMAIL));
const familyDb = () => db('family_1', VERIFIED(FAMILY_EMAIL));
const workerDb = (uid = WORKER) => db(uid, VERIFIED(`${uid}@example.com`));
const strangerDb = () => db(STRANGER, VERIFIED('stranger@example.com'));
// Staff roles come from staff/{uid} documents (seeded below), not from the sign-in token.
const superDb = () => db(SUPER, VERIFIED('owner@example.com'));
const managerDb = () => db(MANAGER, VERIFIED('manager@example.com'));
const NEW_HIRE_EMAIL = 'newhire@example.com';
const newHireDb = () => db('newhire_1', VERIFIED(NEW_HIRE_EMAIL));

const now = () => Timestamp.now();

function workerProfile(uid: string, status: 'pending' | 'verified' | 'suspended') {
  return {
    uid,
    fullName: 'Rahima Akter',
    workerType: 'nurse',
    specialty: 'Post-surgery care',
    experienceYears: 5,
    licenseOrCertNo: 'BNMC-12345',
    serviceAreas: ['Gulshan, Dhaka'],
    shiftTypes: ['12h_day'],
    dailyRateBdt: 2000,
    languages: 'Bangla, English',
    bio: 'Experienced registered nurse for home care.',
    verificationStatus: status,
    availableForWork: true,
  };
}

function careRequest(overrides: Record<string, unknown> = {}) {
  return {
    clientUid: CLIENT,
    clientFirstName: 'Tanvir',
    patientCategory: 'elder_parent',
    patientAgeLabel: '74 yrs (Father)',
    careNeeds: 'Daily mobility help and BP checks',
    requiredWorkerType: 'nurse',
    cityArea: 'Gulshan, Dhaka',
    shiftType: '12h_day',
    budgetBdt: 2000,
    preferredWorkerId: '',
    assignedWorkerId: '',
    patientName: '',
    status: 'open',
    careType: '',
    planDuration: '',
    startDate: '',
    caregiverPreference: 'any',
    ...overrides,
  };
}

function careCase(overrides: Record<string, unknown> = {}) {
  return {
    requestId: 'req_1',
    clientUid: CLIENT,
    clientName: 'Tanvir',
    patientName: 'Abdul Karim',
    patientAgeLabel: '74 yrs (Father)',
    patientCategory: 'elder_parent',
    cityArea: 'Gulshan, Dhaka',
    careSummary: 'Daily mobility help and BP checks',
    shiftType: '12h_day',
    assignedWorkerId: WORKER,
    assignedWorkerName: 'Rahima Akter',
    assignedWorkerType: 'nurse',
    familyEmails: [FAMILY_EMAIL],
    status: 'active',
    ...overrides,
  };
}

function hourlyLog(overrides: Record<string, unknown> = {}) {
  return {
    caseId: 'case_1',
    clientUid: CLIENT,
    assignedWorkerId: WORKER,
    familyEmails: [FAMILY_EMAIL],
    workerUid: WORKER,
    workerName: 'Rahima Akter',
    logDate: '2026-12-05',
    hourSlot: '08:00 AM',
    bloodPressure: '120/80',
    pulseBpm: 74,
    tempF: 98.4,
    spo2: 98,
    bloodSugarMmol: '6.1',
    medicationGiven: 'Morning tablets',
    mealHydration: 'Breakfast, 250ml water',
    moodMobility: 'Alert',
    notes: 'Stable morning.',
    conditionFlag: 'normal',
    createdAt: serverTimestamp(),
    ...overrides,
  };
}

/** Seeds verified/pending workers, an open request, an active case. */
async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore() as unknown as Firestore;
    const t = now();
    await setDoc(doc(f, 'workers', WORKER), { ...workerProfile(WORKER, 'verified'), createdAt: t, updatedAt: t });
    await setDoc(doc(f, 'workers', WORKER_B), { ...workerProfile(WORKER_B, 'verified'), uid: WORKER_B, createdAt: t, updatedAt: t });
    await setDoc(doc(f, 'workers', PENDING_WORKER), { ...workerProfile(PENDING_WORKER, 'pending'), uid: PENDING_WORKER, createdAt: t, updatedAt: t });
    await setDoc(doc(f, 'workers', WORKER, 'private', 'kyc'), {
      uid: WORKER, email: 'w1@example.com', phone: '+8801700000000', nidRef: 'NID-1234', fullAddress: 'Road 1, Dhaka', updatedAt: t,
    });
    await setDoc(doc(f, 'careRequests', 'req_1'), { ...careRequest(), createdAt: t, updatedAt: t });
    await setDoc(doc(f, 'careRequests', 'req_1', 'private', 'contact'), {
      clientUid: CLIENT, contactPhone: '+8801711111111', streetAddress: 'House 18, Gulshan-2', familyEmails: [FAMILY_EMAIL], doctorContact: '', updatedAt: t,
    });
    await setDoc(doc(f, 'careCases', 'case_1'), { ...careCase(), createdAt: t, updatedAt: t });
    await setDoc(doc(f, 'careCases', 'case_1', 'private', 'details'), {
      clientUid: CLIENT, emergencyPhone: '+8801711111111', streetAddress: 'House 18, Gulshan-2', doctorContact: 'Dr. Rahman', updatedAt: t,
    });
    await setDoc(doc(f, 'careCases', 'case_1', 'hourlyLogs', 'log_1'), { ...hourlyLog(), createdAt: t });
    await setDoc(doc(f, 'staff', SUPER), { uid: SUPER, email: 'owner@example.com', displayName: 'Owner', role: 'super_admin', updatedAt: t });
    await setDoc(doc(f, 'staff', MANAGER), { uid: MANAGER, email: 'manager@example.com', displayName: 'Manager', role: 'care_manager', updatedAt: t });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-carepoint',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

afterAll(async () => {
  await env?.cleanup();
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Dirty dozen (original attack list)', () => {
  it('1. a new worker cannot register as already verified', async () => {
    const f = workerDb('worker_new');
    const base = { ...workerProfile('worker_new', 'verified'), createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(f, 'workers', 'worker_new'), base));
    await assertSucceeds(setDoc(doc(f, 'workers', 'worker_new'), { ...base, verificationStatus: 'pending' }));
  });

  it('2. a worker cannot verify themselves, but can edit their bio', async () => {
    const f = workerDb(PENDING_WORKER);
    await assertFails(updateDoc(doc(f, 'workers', PENDING_WORKER), { verificationStatus: 'verified', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(f, 'workers', PENDING_WORKER), { bio: 'Updated bio with more detail.', updatedAt: serverTimestamp() }));
  });

  it('3. extra (ghost) fields on a care request are rejected', async () => {
    const f = clientDb();
    const ok = { ...careRequest(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(f, 'careRequests', 'req_new'), { ...ok, isPriorityVip: true }));
    await assertSucceeds(setDoc(doc(f, 'careRequests', 'req_new'), ok));
  });

  const application = (workerUid: string) => ({
    requestId: 'req_1', clientUid: CLIENT, workerUid, workerName: 'Rahima Akter', workerType: 'nurse',
    proposedRateBdt: 2000, pitchNote: 'I can start tomorrow.', status: 'submitted', createdAt: serverTimestamp(),
  });

  it('4. an unverified worker cannot apply; a verified one can', async () => {
    await assertFails(setDoc(doc(workerDb(PENDING_WORKER), 'careRequests', 'req_1', 'applications', PENDING_WORKER), application(PENDING_WORKER)));
    await assertSucceeds(setDoc(doc(workerDb(WORKER), 'careRequests', 'req_1', 'applications', WORKER), application(WORKER)));
  });

  it('5. a worker cannot apply in another worker\'s name', async () => {
    await assertFails(setDoc(doc(workerDb(WORKER), 'careRequests', 'req_1', 'applications', WORKER_B), application(WORKER_B)));
  });

  it('6. only the assigned worker can write hourly logs', async () => {
    await assertFails(setDoc(doc(workerDb(WORKER_B), 'careCases', 'case_1', 'hourlyLogs', 'log_x'), hourlyLog({ workerUid: WORKER_B })));
    await assertSucceeds(setDoc(doc(workerDb(WORKER), 'careCases', 'case_1', 'hourlyLogs', 'log_x'), hourlyLog()));
  });

  it('7. no logs after a case is completed', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'careCases', 'case_1'), { status: 'completed' });
    });
    await assertFails(setDoc(doc(workerDb(WORKER), 'careCases', 'case_1', 'hourlyLogs', 'log_x'), hourlyLog()));
  });

  it('8. back-dated timestamps are rejected', async () => {
    const f = clientDb();
    const old = Timestamp.fromDate(new Date('2020-01-01T00:00:00Z'));
    await assertFails(setDoc(doc(f, 'careRequests', 'req_old'), { ...careRequest(), createdAt: old, updatedAt: old }));
  });

  it('9. private KYC is only for the worker and staff', async () => {
    await assertFails(getDoc(doc(clientDb(), 'workers', WORKER, 'private', 'kyc')));
    await assertSucceeds(getDoc(doc(workerDb(WORKER), 'workers', WORKER, 'private', 'kyc')));
    await assertSucceeds(getDoc(doc(managerDb(), 'workers', WORKER, 'private', 'kyc')));
  });

  it('10. an email or a forged token claim gives no admin power (roles come from staff docs)', async () => {
    const pretender = db('pretender', VERIFIED('owner@example.com'));
    await assertFails(getDocs(collection(pretender, 'careCases')));
    await assertFails(getDocs(collection(pretender, 'staff')));
    const forged = db('forger', { ...VERIFIED('forger@example.com'), role: 'super_admin' });
    await assertFails(getDocs(collection(forged, 'careCases')));
  });

  it('11. invalid document ids are rejected', async () => {
    const f = clientDb();
    const ok = { ...careRequest(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(f, 'careRequests', 'bad$id'), ok));
    await assertFails(setDoc(doc(f, 'careRequests', 'x'.repeat(200)), ok));
  });

  it('12. family members cannot edit clinical logs', async () => {
    await assertFails(updateDoc(doc(familyDb(), 'careCases', 'case_1', 'hourlyLogs', 'log_1'), { notes: 'Edited note', pulseBpm: 99 }));
    await assertFails(updateDoc(doc(clientDb(), 'careCases', 'case_1', 'hourlyLogs', 'log_1'), { notes: 'Edited note' }));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Staff roles (0.2 / 0.6)', () => {
  it('any staff role can list workers, requests and cases', async () => {
    await assertSucceeds(getDocs(collection(managerDb(), 'workers')));
    await assertSucceeds(getDocs(collection(managerDb(), 'careRequests')));
    await assertSucceeds(getDocs(collection(managerDb(), 'careCases')));
  });

  it('a normal user cannot list every case', async () => {
    await assertFails(getDocs(collection(strangerDb(), 'careCases')));
  });

  it('only the super admin can read the staff list', async () => {
    await assertSucceeds(getDocs(collection(superDb(), 'staff')));
    await assertFails(getDocs(collection(managerDb(), 'staff')));
  });

  it('nobody can make themselves staff without an invite', async () => {
    const me = newHireDb();
    await assertFails(setDoc(doc(me, 'staff', 'newhire_1'), {
      uid: 'newhire_1', email: NEW_HIRE_EMAIL, displayName: 'New Hire', role: 'super_admin', updatedAt: serverTimestamp(),
    }));
  });

  it('only the super admin can invite', async () => {
    const invite = { email: NEW_HIRE_EMAIL, role: 'care_manager', createdAt: serverTimestamp() };
    await assertFails(setDoc(doc(managerDb(), 'staffInvites', NEW_HIRE_EMAIL), { ...invite, invitedBy: MANAGER }));
    await assertSucceeds(setDoc(doc(superDb(), 'staffInvites', NEW_HIRE_EMAIL), { ...invite, invitedBy: SUPER }));
  });

  it('an invited person accepts with exactly the invited role', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'staffInvites', NEW_HIRE_EMAIL), {
        email: NEW_HIRE_EMAIL, role: 'care_manager', invitedBy: SUPER, createdAt: Timestamp.now(),
      });
    });
    const me = newHireDb();
    const member = (role: string) => ({ uid: 'newhire_1', email: NEW_HIRE_EMAIL, displayName: 'New Hire', role, updatedAt: serverTimestamp() });
    await assertFails(setDoc(doc(me, 'staff', 'newhire_1'), member('super_admin')));
    const batch = writeBatch(me);
    batch.set(doc(me, 'staff', 'newhire_1'), member('care_manager'));
    batch.delete(doc(me, 'staffInvites', NEW_HIRE_EMAIL));
    await assertSucceeds(batch.commit());
    await assertSucceeds(getDocs(collection(newHireDb(), 'careRequests')));
  });

  it('someone else cannot use an invite meant for another email', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'staffInvites', NEW_HIRE_EMAIL), {
        email: NEW_HIRE_EMAIL, role: 'care_manager', invitedBy: SUPER, createdAt: Timestamp.now(),
      });
    });
    await assertFails(getDoc(doc(strangerDb(), 'staffInvites', NEW_HIRE_EMAIL)));
    await assertFails(setDoc(doc(strangerDb(), 'staff', STRANGER), {
      uid: STRANGER, email: NEW_HIRE_EMAIL, displayName: 'X', role: 'care_manager', updatedAt: serverTimestamp(),
    }));
  });

  it('the super admin changes or removes others, but never themselves', async () => {
    await assertSucceeds(updateDoc(doc(superDb(), 'staff', MANAGER), { role: 'finance', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(superDb(), 'staff', SUPER), { role: 'finance', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(managerDb(), 'staff', MANAGER), { role: 'super_admin', updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(superDb(), 'staff', MANAGER)));
    await assertFails(deleteDoc(doc(superDb(), 'staff', SUPER)));
  });

  it('staff can verify a worker', async () => {
    await assertSucceeds(updateDoc(doc(managerDb(), 'workers', PENDING_WORKER), { verificationStatus: 'verified', updatedAt: serverTimestamp() }));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Approval before care starts (0.14)', () => {
  it('the client can choose a verified worker (pending approval)', async () => {
    await assertSucceeds(updateDoc(doc(clientDb(), 'careRequests', 'req_1'), {
      assignedWorkerId: WORKER, patientName: 'Abdul Karim', status: 'pending_approval', updatedAt: serverTimestamp(),
    }));
  });

  it('the client cannot choose an unverified worker', async () => {
    await assertFails(updateDoc(doc(clientDb(), 'careRequests', 'req_1'), {
      assignedWorkerId: PENDING_WORKER, patientName: 'Abdul Karim', status: 'pending_approval', updatedAt: serverTimestamp(),
    }));
  });

  it('the client cannot start care by themselves', async () => {
    await assertFails(updateDoc(doc(clientDb(), 'careRequests', 'req_1'), {
      assignedWorkerId: WORKER, status: 'assigned', updatedAt: serverTimestamp(),
    }));
    await assertFails(setDoc(doc(clientDb(), 'careCases', 'case_new'), { ...careCase(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });

  it('staff approve: request becomes assigned and the case is created together', async () => {
    const f = managerDb();
    const batch = writeBatch(f);
    batch.update(doc(f, 'careRequests', 'req_1'), { assignedWorkerId: WORKER, patientName: 'Abdul Karim', status: 'assigned', updatedAt: serverTimestamp() });
    batch.set(doc(f, 'careCases', 'case_new'), { ...careCase(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    batch.set(doc(f, 'careCases', 'case_new', 'private', 'details'), {
      clientUid: CLIENT, emergencyPhone: '+8801711111111', streetAddress: 'House 18, Gulshan-2', doctorContact: '', updatedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
  });

  it('staff cannot create a case unless the request is assigned to that worker', async () => {
    const f = managerDb();
    await assertFails(setDoc(doc(f, 'careCases', 'case_new'), { ...careCase(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });

  it('the chosen worker sees the client address only after care is assigned', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'careRequests', 'req_1'), { assignedWorkerId: WORKER, patientName: 'Abdul Karim', status: 'pending_approval' });
    });
    await assertFails(getDoc(doc(workerDb(WORKER), 'careRequests', 'req_1', 'private', 'contact')));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'careRequests', 'req_1'), { status: 'assigned' });
    });
    await assertSucceeds(getDoc(doc(workerDb(WORKER), 'careRequests', 'req_1', 'private', 'contact')));
  });

  it('the client can cancel while waiting for approval', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore() as unknown as Firestore, 'careRequests', 'req_1'), { assignedWorkerId: WORKER, patientName: 'Abdul Karim', status: 'pending_approval' });
    });
    await assertSucceeds(updateDoc(doc(clientDb(), 'careRequests', 'req_1'), { status: 'cancelled', assignedWorkerId: '', updatedAt: serverTimestamp() }));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Booking form requests', () => {
  const booking = (overrides: Record<string, unknown> = {}) => ({
    ...careRequest({
      budgetBdt: 0,
      careType: 'elder_full_time',
      planDuration: 'monthly',
      startDate: '2026-12-10',
      caregiverPreference: 'female',
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  });

  it('accepts a booking with "price set by Carepoint" (budget 0)', async () => {
    await assertSucceeds(setDoc(doc(clientDb(), 'careRequests', 'req_book'), booking()));
  });

  it('rejects a budget between 1 and 299, an unknown plan length or a badly written date', async () => {
    await assertFails(setDoc(doc(clientDb(), 'careRequests', 'req_book'), booking({ budgetBdt: 100 })));
    await assertFails(setDoc(doc(clientDb(), 'careRequests', 'req_book'), booking({ planDuration: 'yearly' })));
    await assertFails(setDoc(doc(clientDb(), 'careRequests', 'req_book'), booking({ startDate: '10/12/2026' })));
    await assertFails(setDoc(doc(clientDb(), 'careRequests', 'req_book'), booking({ caregiverPreference: 'robot' })));
  });

  it('rejects a request that leaves out the new booking fields', async () => {
    const { careType, ...withoutCareType } = booking();
    void careType;
    await assertFails(setDoc(doc(clientDb(), 'careRequests', 'req_book'), withoutCareType));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Privacy fixes (0.9 / 0.10)', () => {
  it('invited family can read updates but not the address', async () => {
    await assertSucceeds(getDoc(doc(familyDb(), 'careCases', 'case_1')));
    await assertSucceeds(getDocs(query(collection(familyDb(), 'careCases', 'case_1', 'hourlyLogs'), where('familyEmails', 'array-contains', FAMILY_EMAIL))));
    await assertFails(getDoc(doc(familyDb(), 'careCases', 'case_1', 'private', 'details')));
  });

  it('the client and the assigned worker can read the address', async () => {
    await assertSucceeds(getDoc(doc(clientDb(), 'careCases', 'case_1', 'private', 'details')));
    await assertSucceeds(getDoc(doc(workerDb(WORKER), 'careCases', 'case_1', 'private', 'details')));
  });

  it('a log must carry exactly the case\'s family list', async () => {
    await assertFails(setDoc(doc(workerDb(WORKER), 'careCases', 'case_1', 'hourlyLogs', 'log_x'), hourlyLog({ familyEmails: [FAMILY_EMAIL, 'outsider@example.com'] })));
  });

  it('strangers cannot read a care case', async () => {
    await assertFails(getDoc(doc(strangerDb(), 'careCases', 'case_1')));
    await assertFails(getDoc(doc(db(null), 'careCases', 'case_1')));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Invites by email (workers and family)', () => {
  const NURSE_EMAIL = 'nurse.new@example.com';
  const nurseDb = () => db('nurse_new', VERIFIED(NURSE_EMAIL));
  const workerInvite = (overrides: Record<string, unknown> = {}) => ({
    email: NURSE_EMAIL,
    fullName: 'Nasrin Sultana',
    workerType: 'nurse',
    invitedBy: SUPER,
    createdAt: serverTimestamp(),
    ...overrides,
  });
  const seedWorkerInvite = () =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, 'workerInvites', NURSE_EMAIL), {
        ...workerInvite(), createdAt: Timestamp.now(),
      });
    });

  it('only the super admin can invite a nurse or caregiver', async () => {
    await assertFails(setDoc(doc(managerDb(), 'workerInvites', NURSE_EMAIL), workerInvite({ invitedBy: MANAGER })));
    await assertFails(setDoc(doc(strangerDb(), 'workerInvites', NURSE_EMAIL), workerInvite({ invitedBy: STRANGER })));
    await assertSucceeds(setDoc(doc(superDb(), 'workerInvites', NURSE_EMAIL), workerInvite()));
  });

  it('a worker invite must have the right fields', async () => {
    await assertFails(setDoc(doc(superDb(), 'workerInvites', NURSE_EMAIL), workerInvite({ workerType: 'doctor' })));
    await assertFails(setDoc(doc(superDb(), 'workerInvites', NURSE_EMAIL), workerInvite({ verified: true })));
    await assertFails(setDoc(doc(superDb(), 'workerInvites', NURSE_EMAIL), workerInvite({ email: 'other@example.com' })));
    await assertFails(setDoc(doc(superDb(), 'workerInvites', 'Nurse.New@Example.com'), workerInvite({ email: 'Nurse.New@Example.com' })));
  });

  it('only the invited person (and the super admin) can see a worker invite', async () => {
    await seedWorkerInvite();
    await assertSucceeds(getDoc(doc(nurseDb(), 'workerInvites', NURSE_EMAIL)));
    await assertSucceeds(getDocs(collection(superDb(), 'workerInvites')));
    await assertFails(getDoc(doc(strangerDb(), 'workerInvites', NURSE_EMAIL)));
    await assertFails(getDocs(collection(managerDb(), 'workerInvites')));
    await assertFails(getDocs(collection(nurseDb(), 'workerInvites')));
  });

  it('an invited worker still starts as pending and cannot change the invite', async () => {
    await seedWorkerInvite();
    const me = nurseDb();
    await assertFails(updateDoc(doc(me, 'workerInvites', NURSE_EMAIL), { workerType: 'caregiver' }));
    await assertFails(setDoc(doc(me, 'workers', 'nurse_new'), {
      ...workerProfile('nurse_new', 'verified'), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(setDoc(doc(me, 'workers', 'nurse_new'), {
      ...workerProfile('nurse_new', 'pending'), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(deleteDoc(doc(me, 'workerInvites', NURSE_EMAIL)));
  });

  it('someone else cannot remove a worker invite', async () => {
    await seedWorkerInvite();
    await assertFails(deleteDoc(doc(strangerDb(), 'workerInvites', NURSE_EMAIL)));
    await assertSucceeds(deleteDoc(doc(superDb(), 'workerInvites', NURSE_EMAIL)));
  });

  it('staff can add a family member to a case; the worker and strangers cannot', async () => {
    const list = [FAMILY_EMAIL, 'brother@example.com'];
    await assertFails(updateDoc(doc(workerDb(WORKER), 'careCases', 'case_1'), { familyEmails: list, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(strangerDb(), 'careCases', 'case_1'), { familyEmails: list, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(managerDb(), 'careCases', 'case_1'), { familyEmails: list, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(managerDb(), 'careCases', 'case_1', 'hourlyLogs', 'log_1'), { familyEmails: list }));
    const brother = db('brother_1', VERIFIED('brother@example.com'));
    await assertSucceeds(getDoc(doc(brother, 'careCases', 'case_1')));
    await assertFails(getDoc(doc(brother, 'careCases', 'case_1', 'private', 'details')));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('Worker daily work: attendance, hourly updates, daily report', () => {
  /** Today's date in Bangladesh, like the app uses. */
  const dhakaToday = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const daysAgo = (n: number) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      new Date(Date.now() - n * 86400000)
    );
  const checkIn = (date: string, overrides: Record<string, unknown> = {}) => ({
    caseId: 'case_1',
    clientUid: CLIENT,
    assignedWorkerId: WORKER,
    familyEmails: [FAMILY_EMAIL],
    workerUid: WORKER,
    workerName: 'Rahima Akter',
    shiftDate: date,
    checkInAt: serverTimestamp(),
    checkOutAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  });
  const attendanceRef = (f: Firestore, date: string) => doc(f, 'careCases', 'case_1', 'attendance', date);
  const seedCheckIn = (date: string) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const t = Timestamp.now();
      await setDoc(attendanceRef(ctx.firestore() as unknown as Firestore, date), {
        ...checkIn(date), checkInAt: t, createdAt: t, updatedAt: t,
      });
    });

  it('the assigned worker can check in today; others cannot', async () => {
    const today = dhakaToday();
    await assertFails(setDoc(attendanceRef(workerDb(WORKER_B), today), checkIn(today, { workerUid: WORKER_B, assignedWorkerId: WORKER_B })));
    await assertFails(setDoc(attendanceRef(familyDb(), today), checkIn(today, { workerUid: 'family_1' })));
    await assertFails(setDoc(attendanceRef(clientDb(), today), checkIn(today, { workerUid: CLIENT })));
    await assertSucceeds(setDoc(attendanceRef(workerDb(WORKER), today), checkIn(today)));
  });

  it('a check-in must be for today and at the real time', async () => {
    const today = dhakaToday();
    const yesterday = daysAgo(2);
    await assertFails(setDoc(attendanceRef(workerDb(WORKER), yesterday), checkIn(yesterday)));
    await assertFails(setDoc(attendanceRef(workerDb(WORKER), today), checkIn(today, { checkInAt: Timestamp.fromDate(new Date(Date.now() - 3 * 3600000)) })));
    await assertFails(setDoc(attendanceRef(workerDb(WORKER), today), checkIn(today, { checkOutAt: serverTimestamp() })));
    await assertFails(setDoc(attendanceRef(workerDb(WORKER), today), checkIn(today, { shiftDate: yesterday })));
    await assertFails(setDoc(attendanceRef(workerDb(WORKER), today), checkIn(today, { location: 'home' })));
  });

  it('the worker checks out once, at the real time, and cannot change the check-in', async () => {
    const today = dhakaToday();
    await seedCheckIn(today);
    const me = workerDb(WORKER);
    await assertFails(updateDoc(attendanceRef(me, today), { checkInAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(attendanceRef(me, today), { checkOutAt: Timestamp.fromDate(new Date(Date.now() + 3600000)), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(attendanceRef(workerDb(WORKER_B), today), { checkOutAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(attendanceRef(me, today), { checkOutAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(attendanceRef(me, today), { checkOutAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });

  it('the family can see attendance but never change it; strangers cannot see it', async () => {
    const today = dhakaToday();
    await seedCheckIn(today);
    await assertSucceeds(getDoc(attendanceRef(familyDb(), today)));
    await assertSucceeds(getDocs(query(collection(clientDb(), 'careCases', 'case_1', 'attendance'), where('clientUid', '==', CLIENT))));
    await assertFails(getDoc(attendanceRef(strangerDb(), today)));
    await assertFails(updateDoc(attendanceRef(familyDb(), today), { checkOutAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(attendanceRef(clientDb(), today), { checkOutAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(attendanceRef(clientDb(), today), { familyEmails: [FAMILY_EMAIL, 'brother@example.com'] }));
  });

  it('an hourly update can have an activity and no vitals (0 = not measured)', async () => {
    const me = workerDb(WORKER);
    await assertSucceeds(setDoc(doc(me, 'careCases', 'case_1', 'hourlyLogs', 'log_a'), hourlyLog({
      activity: 'Breakfast assistance', bloodPressure: '', pulseBpm: 0, tempF: 0, spo2: 0, bloodSugarMmol: '',
    })));
    await assertFails(setDoc(doc(me, 'careCases', 'case_1', 'hourlyLogs', 'log_b'), hourlyLog({ pulseBpm: 5 })));
    await assertFails(setDoc(doc(me, 'careCases', 'case_1', 'hourlyLogs', 'log_c'), hourlyLog({ activity: 'x'.repeat(61) })));
  });

  it('the daily report accepts mood, food, incident and activities, and checks them', async () => {
    const me = workerDb(WORKER);
    const report = (overrides: Record<string, unknown> = {}) => ({
      caseId: 'case_1', clientUid: CLIENT, assignedWorkerId: WORKER, familyEmails: [FAMILY_EMAIL],
      workerUid: WORKER, workerName: 'Rahima Akter', reportDate: '2026-12-05', overallCondition: 'stable',
      daySummary: 'A calm day, ate well and walked twice.', medicationsSummary: 'All doses given',
      sleepAppetite: 'Slept 2 hours after lunch', nextShiftNotes: '', doctorEscalation: false,
      moodBehavior: 'calm', foodWaterIntake: 'good', incident: false, incidentDetails: '',
      activities: ['medication', 'mobility', 'hygiene'], activitiesOther: '',
      createdAt: serverTimestamp(), ...overrides,
    });
    await assertSucceeds(setDoc(doc(me, 'careCases', 'case_1', 'dailyReports', 'rep_a'), report()));
    await assertFails(setDoc(doc(me, 'careCases', 'case_1', 'dailyReports', 'rep_b'), report({ moodBehavior: 'furious' })));
    await assertFails(setDoc(doc(me, 'careCases', 'case_1', 'dailyReports', 'rep_c'), report({ activities: ['medication', 'surgery'] })));
    await assertFails(setDoc(doc(me, 'careCases', 'case_1', 'dailyReports', 'rep_d'), report({ incident: 'yes' })));
  });
});
