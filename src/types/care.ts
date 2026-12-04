import { Timestamp } from 'firebase/firestore';

export type PanelId = 'general' | 'family' | 'worker' | 'admin';

export type WorkerType = 'nurse' | 'caregiver';
export type VerificationStatus = 'pending' | 'verified' | 'suspended';
export type PatientCategory = 'elder_parent' | 'child_infant' | 'post_surgery' | 'special_needs';
export type ShiftType = '8h_day' | '12h_day' | '12h_night' | '24h_live_in';
export type RequestStatus = 'open' | 'assigned' | 'cancelled';
export type CaseStatus = 'active' | 'paused' | 'completed';
export type ConditionFlag = 'normal' | 'attention' | 'urgent';
export type OverallCondition = 'stable' | 'improving' | 'needs_review' | 'critical';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'olaondj@gmail.com';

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
  assignedWorkerId: string;
  status: RequestStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CareRequestPrivateContact {
  clientUid: string;
  contactPhone: string;
  streetAddress: string;
  familyEmails: string[];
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
  createdAt: Timestamp;
}
