import { Timestamp } from 'firebase/firestore';

export type PanelId = 'general' | 'family' | 'worker' | 'admin';

export type WorkerType = 'nurse' | 'caregiver';
export type VerificationStatus = 'pending' | 'verified' | 'suspended';
export type PatientCategory = 'elder_parent' | 'child_infant' | 'post_surgery' | 'special_needs';
export type ShiftType = '8h_day' | '12h_day' | '12h_night' | '24h_live_in';
export type PlanDuration = 'few_hours' | 'daily' | 'weekly' | 'monthly';
export type CaregiverPreference = 'any' | 'female' | 'male';

export const PLAN_DURATION_LABELS: Record<PlanDuration, string> = {
  few_hours: 'Few Hours',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export const CAREGIVER_PREFERENCE_LABELS: Record<CaregiverPreference, string> = {
  any: 'No preference',
  female: 'Female caregiver',
  male: 'Male caregiver',
};

export type RequestStatus = 'open' | 'pending_approval' | 'assigned' | 'cancelled';
export type CaseStatus = 'active' | 'paused' | 'completed';
export type ConditionFlag = 'normal' | 'attention' | 'urgent';
export type OverallCondition = 'stable' | 'improving' | 'needs_review' | 'critical';

/**
 * Carepoint staff roles, stored in `staff/{uid}` documents (works on the free Firebase plan).
 * The super admin invites people by email (`staffInvites/{email}`); the invite becomes a staff
 * document when that person signs in. The first super admin is added once in the Firebase console.
 */
export type StaffRole = 'super_admin' | 'care_manager' | 'nurse_supervisor' | 'finance';

export const STAFF_ROLES: StaffRole[] = ['super_admin', 'care_manager', 'nurse_supervisor', 'finance'];

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  care_manager: 'Care Manager',
  nurse_supervisor: 'Nurse Supervisor',
  finance: 'Finance',
};

export interface StaffMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  updatedAt: Timestamp;
}

export const WORKER_TYPE_LABELS: Record<WorkerType, string> = {
  nurse: 'Nurse',
  caregiver: 'Caregiver',
};

/**
 * The super admin invites a nurse or caregiver by Gmail (`workerInvites/{email}`).
 * When that person signs in with the same Google account, they see only the Worker Portal,
 * fill in their profile, and the invite is removed. Verification still happens as usual.
 */
export interface WorkerInvite {
  id: string;
  email: string;
  fullName: string;
  workerType: WorkerType;
  invitedBy: string;
  createdAt: Timestamp;
}

export interface StaffInvite {
  id: string;
  email: string;
  role: StaffRole;
  invitedBy: string;
  createdAt: Timestamp;
}

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  open: 'Open',
  pending_approval: 'Waiting for Carepoint approval',
  assigned: 'Care started',
  cancelled: 'Cancelled',
};

export const BANGLADESH_AREAS = [
  'Gulshan, Dhaka',
  'Banani, Dhaka',
  'Dhanmondi, Dhaka',
  'Uttara, Dhaka',
  'Bashundhara R/A, Dhaka',
  'Mirpur, Dhaka',
  'Baridhara, Dhaka',
  'Mohammadpur, Dhaka',
  'Motijheel / Bailey Road, Dhaka',
  'Nasirabad / Agrabad, Chattogram',
  'Zindabazar / Shahjalal Upashahar, Sylhet',
  'Rajshahi City',
  'Khulna City',
] as const;

export const PATIENT_CATEGORY_LABELS: Record<PatientCategory, string> = {
  elder_parent: 'Elder & Parent Care',
  child_infant: 'Child & Infant Care',
  post_surgery: 'Post-Surgery & Nursing',
  special_needs: 'Special Needs Companion',
};

export const SHIFT_TYPE_LABELS: Record<ShiftType, string> = {
  '8h_day': '8-Hour Day Shift',
  '12h_day': '12-Hour Day Shift',
  '12h_night': '12-Hour Night Shift',
  '24h_live_in': '24-Hour Live-In Care',
};

export const CONDITION_FLAG_LABELS: Record<ConditionFlag, string> = {
  normal: 'Normal',
  attention: 'Needs Attention',
  urgent: 'Urgent Alert',
};

export const OVERALL_CONDITION_LABELS: Record<OverallCondition, string> = {
  stable: 'Stable',
  improving: 'Improving',
  needs_review: 'Needs Doctor Review',
  critical: 'Critical Escalation',
};

export interface WorkerProfile {
  id: string;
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
  verificationStatus: VerificationStatus;
  availableForWork: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WorkerPrivateKyc {
  uid: string;
  email: string;
  phone: string;
  nidRef: string;
  fullAddress: string;
  updatedAt: Timestamp;
}

export interface CareRequest {
  id: string;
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
  /** Worker chosen by the client (pending_approval) or assigned by staff (assigned). */
  assignedWorkerId: string;
  /** Patient's name, entered by the client when choosing a worker. Empty until then. */
  patientName: string;
  status: RequestStatus;
  /** Care type id from the booking form (see src/data/services.ts), '' for the older quick form. */
  careType: string;
  planDuration: PlanDuration | '';
  /** Requested start date (YYYY-MM-DD, Bangladesh time) or ''. */
  startDate: string;
  caregiverPreference: CaregiverPreference;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CareRequestPrivateContact {
  clientUid: string;
  contactPhone: string;
  streetAddress: string;
  familyEmails: string[];
  /** Attending doctor name & phone (optional), entered when choosing a worker. */
  doctorContact: string;
  updatedAt: Timestamp;
}

export interface WorkerApplication {
  id: string;
  requestId: string;
  clientUid: string;
  workerUid: string;
  workerName: string;
  workerType: WorkerType;
  proposedRateBdt: number;
  pitchNote: string;
  status: 'submitted' | 'accepted' | 'declined';
  createdAt: Timestamp;
}

export interface CareCase {
  id: string;
  requestId: string;
  clientUid: string;
  clientName: string;
  patientName: string;
  patientAgeLabel: string;
  patientCategory: PatientCategory;
  cityArea: string;
  careSummary: string;
  shiftType: ShiftType;
  assignedWorkerId: string;
  assignedWorkerName: string;
  assignedWorkerType: WorkerType;
  familyEmails: string[];
  status: CaseStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CareCasePrivateDetails {
  clientUid: string;
  emergencyPhone: string;
  streetAddress: string;
  doctorContact: string;
  updatedAt: Timestamp;
}

export interface HourlyLog {
  id: string;
  caseId: string;
  clientUid: string;
  assignedWorkerId: string;
  familyEmails: string[];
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
  /** What the worker did this hour, e.g. "Breakfast assistance" (newer logs only). */
  activity?: string;
  createdAt: Timestamp;
}

export interface DailyReport {
  id: string;
  caseId: string;
  clientUid: string;
  assignedWorkerId: string;
  familyEmails: string[];
  workerUid: string;
  workerName: string;
  reportDate: string;
  overallCondition: OverallCondition;
  daySummary: string;
  medicationsSummary: string;
  sleepAppetite: string;
  nextShiftNotes: string;
  doctorEscalation: boolean;
  // Newer reports also have these (from the redesigned Worker Portal).
  moodBehavior?: MoodBehavior;
  foodWaterIntake?: IntakeLevel;
  incident?: boolean;
  incidentDetails?: string;
  activities?: CareActivity[];
  activitiesOther?: string;
  createdAt: Timestamp;
}

/**
 * One shift's attendance: `careCases/{caseId}/attendance/{shiftDate}`.
 * The worker checks in at the start of the shift and out at the end; times come from the server.
 */
export interface Attendance {
  id: string;
  caseId: string;
  clientUid: string;
  assignedWorkerId: string;
  familyEmails: string[];
  workerUid: string;
  workerName: string;
  /** Date the shift started (YYYY-MM-DD, Bangladesh time). Same as the document id. */
  shiftDate: string;
  checkInAt: Timestamp;
  checkOutAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type MoodBehavior =
  | 'calm'
  | 'happy'
  | 'anxious'
  | 'confused'
  | 'agitated'
  | 'sad'
  | 'sleepy';

export const MOOD_BEHAVIOR_LABELS: Record<MoodBehavior, string> = {
  calm: 'Calm and relaxed',
  happy: 'Happy and cheerful',
  anxious: 'Anxious or worried',
  confused: 'Confused',
  agitated: 'Irritable or agitated',
  sad: 'Low or sad',
  sleepy: 'Sleepy or tired',
};

export type IntakeLevel = 'good' | 'fair' | 'poor' | 'refused';

export const INTAKE_LABELS: Record<IntakeLevel, string> = {
  good: 'Good: ate and drank well',
  fair: 'Fair: about half',
  poor: 'Poor: very little',
  refused: 'Refused food or water',
};

export type CareActivity =
  | 'medication'
  | 'mobility'
  | 'hygiene'
  | 'meals'
  | 'exercise'
  | 'companionship'
  | 'health_check'
  | 'other';

export const CARE_ACTIVITY_LABELS: Record<CareActivity, string> = {
  medication: 'Medication',
  mobility: 'Mobility support',
  hygiene: 'Hygiene (bath, toilet, changing)',
  meals: 'Meals and feeding',
  exercise: 'Exercise or walk',
  companionship: 'Companionship',
  health_check: 'Health check (vitals)',
  other: 'Other',
};

/** Quick-tap suggestions for "What did you do this hour?". */
export const HOURLY_ACTIVITY_SUGGESTIONS = [
  'Breakfast assistance',
  'Medication given',
  'Morning walk',
  'Bathing and hygiene',
  'Toilet or diaper change',
  'Health check',
  'Exercise or physiotherapy',
  'Lunch assistance',
  'Rest or nap',
  'Companionship and talk',
  'Dinner assistance',
  'Sleeping',
];
