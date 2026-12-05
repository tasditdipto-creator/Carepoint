import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  BANGLADESH_AREAS,
  CareCase,
  CareCasePrivateDetails,
  CareRequest,
  CONDITION_FLAG_LABELS,
  ConditionFlag,
  DailyReport,
  HourlyLog,
  OVERALL_CONDITION_LABELS,
  OverallCondition,
  PATIENT_CATEGORY_LABELS,
  SHIFT_TYPE_LABELS,
  ShiftType,
  WorkerApplication,
  WORKER_TYPE_LABELS,
  WorkerInvite,
  WorkerProfile,
  WorkerType,
} from '../types/care';
import {
  checkWorkerAppliedToRequest,
  createDailyReport,
  createHourlyLog,
  getCareCasePrivateDetails,
  getWorkerPrivateKyc,
  subscribeCaseDailyReports,
  subscribeCaseHourlyLogs,
  subscribeMyWorkerProfile,
  subscribeOpenCareRequests,
  subscribeWorkerCareCases,
  submitWorkerApplication,
  upsertWorkerProfile,
} from '../services/careService';
import { removeMyWorkerInvite } from '../services/workerInvites';
import { formatRequestPrice, RequestPlanDetails } from './RequestPlanDetails';
import { dhakaDateIso, dhakaHour, hourSlotLabel, hourSlotsForShift } from '../lib/time';

interface WorkerPanelProps {
  user: User | null;
  /** Set when the super admin invited this person by email. */
  workerInvite?: WorkerInvite | null;
  onSignIn: () => void;
}

// Dates use Bangladesh time, so early-morning logs get the right date.
const todayIso = () => dhakaDateIso();

export const WorkerPanel: React.FC<WorkerPanelProps> = ({ user, workerInvite = null, onSignIn }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'choices' | 'patients'>('profile');

  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Profile form fields
  const [fullName, setFullName] = useState('');
  const [workerType, setWorkerType] = useState<WorkerType>('nurse');
  const [specialty, setSpecialty] = useState('Elder Care & Post-Op Nursing');
  const [experienceYears, setExperienceYears] = useState(3);
  const [licenseOrCertNo, setLicenseOrCertNo] = useState('');
  const [serviceAreas, setServiceAreas] = useState<string[]>(['Gulshan, Dhaka', 'Banani, Dhaka']);
  const [shiftTypes, setShiftTypes] = useState<ShiftType[]>(['12h_day']);
  const [dailyRateBdt, setDailyRateBdt] = useState(1600);
  const [languages, setLanguages] = useState('Bangla, English');
  const [bio, setBio] = useState('');
  const [availableForWork, setAvailableForWork] = useState(true);
  const [phone, setPhone] = useState('');
  const [nidRef, setNidRef] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Client choices (open careRequests)
  const [openRequests, setOpenRequests] = useState<CareRequest[]>([]);
  const [appliedMap, setAppliedMap] = useState<Record<string, WorkerApplication | null>>({});
  const [pitchNotes, setPitchNotes] = useState<Record<string, string>>({});
  const [proposedRates, setProposedRates] = useState<Record<string, number>>({});
  const [applySuccessId, setApplySuccessId] = useState('');

  // Assigned patients
  const [assignedCases, setAssignedCases] = useState<CareCase[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [casePrivate, setCasePrivate] = useState<CareCasePrivateDetails | null>(null);
  const [caseLogs, setCaseLogs] = useState<HourlyLog[]>([]);
  const [caseReports, setCaseReports] = useState<DailyReport[]>([]);

  // Hourly Log Form
  const [logDate, setLogDate] = useState(todayIso());
  const [hourSlot, setHourSlot] = useState(() => hourSlotLabel(dhakaHour()));
  const [bloodPressure, setBloodPressure] = useState('120/80 mmHg');
  const [pulseBpm, setPulseBpm] = useState(76);
  const [tempF, setTempF] = useState(98.4);
  const [spo2, setSpo2] = useState(98);
  const [bloodSugarMmol, setBloodSugarMmol] = useState('6.2 mmol/L');
  const [medicationGiven, setMedicationGiven] = useState('');
  const [mealHydration, setMealHydration] = useState('');
  const [moodMobility, setMoodMobility] = useState('Calm, responsive');
  const [conditionFlag, setConditionFlag] = useState<ConditionFlag>('normal');
  const [hourlyNotes, setHourlyNotes] = useState('');
  const [hourlySaving, setHourlySaving] = useState(false);
  const [hourlySuccess, setHourlySuccess] = useState('');

  // End-of-day Report Form
  const [reportDate, setReportDate] = useState(todayIso());
  const [overallCondition, setOverallCondition] = useState<OverallCondition>('stable');
  const [daySummary, setDaySummary] = useState('');
  const [medicationsSummary, setMedicationsSummary] = useState('');
  const [sleepAppetite, setSleepAppetite] = useState('');
  const [nextShiftNotes, setNextShiftNotes] = useState('');
  const [doctorEscalation, setDoctorEscalation] = useState(false);
  const [reportSaving, setReportSaving] = useState(false);
  const [reportSuccess, setReportSuccess] = useState('');

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    const unsub = subscribeMyWorkerProfile(user.uid, (prof) => {
      setProfile(prof);
      setProfileLoading(false);
      if (prof) {
        setFullName(prof.fullName);
        setWorkerType(prof.workerType);
        setSpecialty(prof.specialty);
        setExperienceYears(prof.experienceYears);
        setLicenseOrCertNo(prof.licenseOrCertNo);
        setServiceAreas(prof.serviceAreas);
        setShiftTypes(prof.shiftTypes);
        setDailyRateBdt(prof.dailyRateBdt);
        setLanguages(prof.languages);
        setBio(prof.bio);
        setAvailableForWork(prof.availableForWork);
      } else if (user.displayName) {
        setFullName(user.displayName);
      }
    });

    getWorkerPrivateKyc(user.uid).then((kyc) => {
      if (kyc) {
        setPhone(kyc.phone);
        setNidRef(kyc.nidRef);
        setFullAddress(kyc.fullAddress);
      }
    });

    return () => unsub();
  }, [user]);

  // Invited by Carepoint: start the form with the invited name and type.
  // If they already have a profile, the invite isn't needed any more.
  useEffect(() => {
    if (profileLoading || !workerInvite) return;
    if (profile) {
      if (user?.email) void removeMyWorkerInvite(user.email);
      return;
    }
    setFullName(workerInvite.fullName);
    setWorkerType(workerInvite.workerType);
  }, [profileLoading, profile, workerInvite, user]);

  useEffect(() => {
    if (!user) {
      setOpenRequests([]);
      setAssignedCases([]);
      return;
    }
    const unsubReqs = subscribeOpenCareRequests(setOpenRequests);
    const unsubCases = subscribeWorkerCareCases(user.uid, (cases) => {
      setAssignedCases(cases);
      setSelectedCaseId((prev) => {
        if (prev && cases.some((c) => c.id === prev)) return prev;
        return cases[0]?.id ?? '';
      });
    });
    return () => {
      unsubReqs();
      unsubCases();
    };
  }, [user]);

  useEffect(() => {
    if (!user || openRequests.length === 0) return;
    openRequests.forEach((req) => {
      checkWorkerAppliedToRequest(req.id, user.uid).then((app) => {
        setAppliedMap((prev) => ({ ...prev, [req.id]: app }));
      });
    });
  }, [user, openRequests]);

  const activeCase = useMemo(
    () => assignedCases.find((c) => c.id === selectedCaseId) || null,
    [assignedCases, selectedCaseId]
  );

  const vitalAdvisory = useMemo(() => {
    const warnings: string[] = [];
    let recommendedFlag: ConditionFlag = 'normal';

    if (spo2 < 90) {
      warnings.push(`Critical low oxygen saturation (${spo2}%)`);
      recommendedFlag = 'urgent';
    } else if (spo2 < 94) {
      warnings.push(`Below-normal SpO2 (${spo2}%)`);
      recommendedFlag = 'attention';
    }

    if (tempF >= 102) {
      warnings.push(`High fever reading (${tempF} °F)`);
      recommendedFlag = 'urgent';
    } else if (tempF >= 100.4 || tempF <= 96.0) {
      warnings.push(`Out-of-range body temperature (${tempF} °F)`);
      if (recommendedFlag !== 'urgent') recommendedFlag = 'attention';
    }

    if (pulseBpm < 50 || pulseBpm > 120) {
      warnings.push(`Significant pulse deviation (${pulseBpm} bpm)`);
      recommendedFlag = 'urgent';
    } else if (pulseBpm < 55 || pulseBpm > 105) {
      warnings.push(`Elevated or low resting pulse (${pulseBpm} bpm)`);
      if (recommendedFlag !== 'urgent') recommendedFlag = 'attention';
    }

    if (warnings.length === 0) return null;
    return { warnings, recommendedFlag };
  }, [spo2, tempF, pulseBpm]);

  useEffect(() => {
    if (!user || !activeCase) {
      setCasePrivate(null);
      setCaseLogs([]);
      setCaseReports([]);
      return;
    }
    const viewer = { uid: user.uid, email: user.email || '', isAdmin: false };
    getCareCasePrivateDetails(activeCase.id).then(setCasePrivate);
    const u1 = subscribeCaseHourlyLogs(activeCase, viewer, setCaseLogs);
    const u2 = subscribeCaseDailyReports(activeCase, viewer, setCaseReports);
    return () => {
      u1();
      u2();
    };
  }, [user, activeCase]);

  const toggleArea = (area: string) => {
    setServiceAreas((prev) => {
      if (prev.includes(area)) {
        return prev.length > 1 ? prev.filter((a) => a !== area) : prev;
      }
      return prev.length < 8 ? [...prev, area] : prev;
    });
  };

  const toggleShift = (shift: ShiftType) => {
    setShiftTypes((prev) => {
      if (prev.includes(shift)) {
        return prev.length > 1 ? prev.filter((s) => s !== shift) : prev;
      }
      return [...prev, shift];
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileErr('');
    setProfileMsg('');

    if (bio.trim().length < 10) {
      setProfileErr('Please write at least 10 characters describing your caregiving or nursing experience.');
      return;
    }
    if (phone.trim().length < 6 || nidRef.trim().length < 4 || fullAddress.trim().length < 4) {
      setProfileErr('Phone number, NID reference, and residential address are required for agency KYC verification.');
      return;
    }

    setProfileSaving(true);
    try {
      await upsertWorkerProfile({
        uid: user.uid,
        fullName,
        workerType,
        specialty,
        experienceYears,
        licenseOrCertNo,
        serviceAreas,
        shiftTypes,
        dailyRateBdt,
        languages,
        bio,
        availableForWork,
        email: user.email || '',
        phone,
        nidRef,
        fullAddress,
        isNew: !profile,
      });
      setProfileMsg(
        profile
          ? 'Profile updated successfully.'
          : 'Registration submitted. Your profile is now in the Super Admin verification queue.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleApplyToRequest = async (req: CareRequest) => {
    if (!profile || profile.verificationStatus !== 'verified') return;
    const note =
      pitchNotes[req.id]?.trim() ||
      `Available for ${SHIFT_TYPE_LABELS[req.shiftType]} in ${req.cityArea} with ${profile.experienceYears} years of experience.`;
    const rate = proposedRates[req.id] ?? profile.dailyRateBdt;
    await submitWorkerApplication({
      request: req,
      worker: profile,
      proposedRateBdt: rate,
      pitchNote: note,
    });
    const refreshed = await checkWorkerAppliedToRequest(req.id, profile.uid);
    setAppliedMap((prev) => ({ ...prev, [req.id]: refreshed }));
    setApplySuccessId(req.id);
  };

  const handleSubmitHourlyLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeCase) return;
    setHourlySuccess('');
    setHourlySaving(true);
    try {
      await createHourlyLog({
        careCase: activeCase,
        workerUid: user.uid,
        workerName: profile?.fullName || user.displayName || 'Caregiver',
        logDate,
        hourSlot,
        bloodPressure,
        pulseBpm,
        tempF,
        spo2,
        bloodSugarMmol,
        medicationGiven: medicationGiven || 'None scheduled this hour',
        mealHydration: mealHydration || 'Water / light fluids offered',
        moodMobility,
        notes: hourlyNotes,
        conditionFlag,
      });
      setHourlyNotes('');
      setMedicationGiven('');
      setMealHydration('');
      setHourlySuccess(`Hourly update for ${hourSlot} (${logDate}) published to Family Monitor.`);
    } finally {
      setHourlySaving(false);
    }
  };

  const handleSubmitDailyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeCase) return;
    setReportSuccess('');
    setReportSaving(true);
    try {
      await createDailyReport({
        careCase: activeCase,
        workerUid: user.uid,
        workerName: profile?.fullName || user.displayName || 'Caregiver',
        reportDate,
        overallCondition,
        daySummary,
        medicationsSummary,
        sleepAppetite,
        nextShiftNotes,
        doctorEscalation,
      });
      setDaySummary('');
      setMedicationsSummary('');
      setSleepAppetite('');
      setNextShiftNotes('');
      setDoctorEscalation(false);
      setReportSuccess(`End-of-Day report for ${reportDate} published to Family Monitor.`);
    } finally {
      setReportSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="bg-white border border-[#DCE6F7] rounded-xl p-10">
          <BriefcaseMedical className="w-8 h-8 text-[#1E50C8] mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Nurse &amp; Caregiver Portal
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Sign in with Google to create your caregiver or BNMC nurse profile, select from open
            client care requests, and submit hour-by-hour vitals and end-of-day family reports.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-lg transition-colors"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DCE6F7] pb-6">
        <div>
          <p className="text-xs font-medium text-[#1E50C8]">Workers Panel — Caregiver &amp; Nurse</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Professional Profile, Client Choices &amp; Shift Reporting
          </h1>
          {profile && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-2">
              <span className="font-semibold text-slate-900">{profile.fullName}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.workerType === 'nurse' ? 'Registered Nurse' : 'Caregiver'}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  profile.verificationStatus === 'verified'
                    ? 'text-emerald-700'
                    : profile.verificationStatus === 'suspended'
                    ? 'text-red-700'
                    : 'text-amber-700'
                }`}
              >
                {profile.verificationStatus === 'verified' ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5" />
                )}
                {profile.verificationStatus === 'verified'
                  ? 'Verified & Active'
                  : profile.verificationStatus === 'suspended'
                  ? 'Suspended'
                  : 'Pending Super Admin Verification'}
              </span>
            </div>
          )}
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 border border-[#DCE6F7] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'profile'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Profile &amp; KYC
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('choices')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'choices'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Client Care Choices ({openRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('patients')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'patients'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Assigned Patients ({assignedCases.length})
          </button>
        </div>
      </div>

      {/* TAB 1: Profile & KYC Registration */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-obsidian-grid text-white border border-[#1E3B7E] rounded-2xl p-6 sm:p-7 space-y-4">
              <p className="text-[11px] font-mono text-sky-300 tracking-wide">
                Bangladesh Agency Onboarding
              </p>
              <h2 className="font-display text-lg font-bold text-white">
                Register &amp; Verify Credentials
              </h2>
              <p className="text-xs text-blue-100/85 leading-relaxed">
                Complete your professional profile and private KYC (phone, NID reference, and
                address). Once the agency Super Admin verifies your credentials, your profile appears
                to clients and you can select open client care requests.
              </p>
              <div className="pt-4 border-t border-white/10 space-y-2 text-xs text-blue-100/90 font-mono">
                <p>01. Register Nurse (BNMC) or Caregiver</p>
                <p>02. Agency owner verifies NID &amp; cert</p>
                <p>03. Apply to open client care requests</p>
                <p>04. Log hourly vitals &amp; daily summary</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            {!profileLoading && !profile && workerInvite && (
              <div className="p-4 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl text-sm text-[#0B1F52] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1E50C8] shrink-0 mt-0.5" />
                <span>
                  Welcome, {workerInvite.fullName}. Carepoint invited you to join as a{' '}
                  {WORKER_TYPE_LABELS[workerInvite.workerType].toLowerCase()}. Fill in the form
                  below and press save. Our team will check your documents and verify you.
                </span>
              </div>
            )}
            {profileLoading ? (
              <div className="h-72 bg-white border border-[#DCE6F7] rounded-xl animate-pulse" />
            ) : (
              <form
                onSubmit={handleSaveProfile}
                className="bg-white border border-[#DCE6F7] rounded-xl p-6 sm:p-8 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Nusrat Jahan, RN"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Professional Role
                    </label>
                    <select
                      value={workerType}
                      onChange={(e) => setWorkerType(e.target.value as WorkerType)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    >
                      <option value="nurse">Registered Nurse (BNMC / Diploma)</option>
                      <option value="caregiver">Trained Caregiver (Elder / Child)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      BNMC / Caregiver Cert No.
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={licenseOrCertNo}
                      onChange={(e) => setLicenseOrCertNo(e.target.value)}
                      placeholder="BNMC-48219 / CERT-BD"
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Years of Experience
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={60}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Daily Shift Rate (BDT ৳)
                    </label>
                    <input
                      type="number"
                      required
                      min={300}
                      max={50000}
                      value={dailyRateBdt}
                      onChange={(e) => setDailyRateBdt(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Primary Specialty
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="Geriatric Care, Insulin & Post-Op Recovery"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Languages Spoken
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={languages}
                      onChange={(e) => setLanguages(e.target.value)}
                      placeholder="Bangla, English"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Bangladesh Service Areas (Select up to 8)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {BANGLADESH_AREAS.map((area) => {
                      const active = serviceAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleArea(area)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-[#1E50C8] text-white border-[#1E50C8]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-[#F5F8FE]'
                          }`}
                        >
                          {area}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-2">
                    Available Shifts
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(SHIFT_TYPE_LABELS) as ShiftType[]).map((s) => {
                      const active = shiftTypes.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleShift(s)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {SHIFT_TYPE_LABELS[s]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Clinical &amp; Caregiving Bio (Public Directory)
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={600}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share your hospital/home-care training, elder dementia or newborn experience..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                  />
                </div>

                {/* Isolated KYC Fields */}
                <div className="pt-4 border-t border-[#DCE6F7] space-y-4">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#1E50C8]" />
                    Private Verification Details (Visible Only to Agency Super Admin)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Mobile Phone
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={30}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880 18XX-XXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Bangladesh NID Reference
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={nidRef}
                        onChange={(e) => setNidRef(e.target.value)}
                        placeholder="NID-1994XXXX"
                        className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Residential Address
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={240}
                        value={fullAddress}
                        onChange={(e) => setFullAddress(e.target.value)}
                        placeholder="Mirpur-10, Dhaka"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                      />
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={availableForWork}
                    onChange={(e) => setAvailableForWork(e.target.checked)}
                    className="rounded border-slate-300 text-[#1E50C8] focus:ring-[#1E50C8]"
                  />
                  Currently available for new client placements
                </label>

                {profileErr && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                    {profileErr}
                  </p>
                )}
                {profileMsg && (
                  <p className="text-xs font-medium text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] rounded-lg px-3.5 py-2.5">
                    {profileMsg}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {profileSaving
                      ? 'Saving...'
                      : profile
                      ? 'Update Worker Profile'
                      : 'Submit Profile for Verification'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Browse & Select Open Client Care Choices */}
      {activeTab === 'choices' && (
        <div className="space-y-6">
          {!profile ? (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-8 text-center">
              <p className="text-sm text-slate-700">
                Please register your caregiver or nurse profile in the{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="font-semibold text-[#1E50C8] underline"
                >
                  My Profile &amp; KYC
                </button>{' '}
                tab before applying to client care choices.
              </p>
            </div>
          ) : profile.verificationStatus !== 'verified' ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-sm text-amber-900">
              Your profile status is currently{' '}
              <span className="font-semibold capitalize">{profile.verificationStatus}</span>. Once
              the agency Super Admin verifies your NID and certification, you can select and apply
              to open client care requests below.
            </div>
          ) : null}

          {openRequests.length === 0 ? (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center text-sm text-slate-600">
              No open client care requests right now. New requests submitted in the General Client
              panel appear here immediately.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {openRequests.map((req) => {
                const existingApp = appliedMap[req.id];
                const canApply = profile?.verificationStatus === 'verified' && !existingApp;
                return (
                  <article
                    key={req.id}
                    className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-500">
                            {PATIENT_CATEGORY_LABELS[req.patientCategory]}
                            <span aria-hidden="true"> · </span>
                            {req.patientAgeLabel}
                          </p>
                          <h3 className="text-base font-semibold text-slate-900 mt-1">
                            {req.clientFirstName}&apos;s Care Request
                          </h3>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#1E50C8] tabular-nums shrink-0">
                          {formatRequestPrice(req)}
                        </span>
                      </div>
                      <RequestPlanDetails req={req} className="mt-3" />

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-3">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {req.cityArea}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{SHIFT_TYPE_LABELS[req.shiftType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">Needs: {req.requiredWorkerType}</span>
                      </div>

                      <p className="text-sm text-slate-700 mt-3 leading-relaxed">{req.careNeeds}</p>
                    </div>

                    {existingApp ? (
                      <div className="p-3.5 bg-[#EBF2FF] border border-[#C9DAFB] rounded-lg text-xs text-[#0B1F52] flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#1E50C8]" />
                          Applied ({existingApp.status}) · Proposed ৳
                          {existingApp.proposedRateBdt.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <div className="pt-4 border-t border-slate-100 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="number"
                            min={300}
                            max={50000}
                            disabled={!canApply}
                            value={proposedRates[req.id] ?? profile?.dailyRateBdt ?? (req.budgetBdt || 1500)}
                            onChange={(e) =>
                              setProposedRates((prev) => ({
                                ...prev,
                                [req.id]: Number(e.target.value),
                              }))
                            }
                            aria-label="Proposed rate in BDT"
                            className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-50"
                          />
                          <input
                            type="text"
                            maxLength={300}
                            disabled={!canApply}
                            value={pitchNotes[req.id] || ''}
                            onChange={(e) =>
                              setPitchNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="Short care note for family..."
                            className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!canApply}
                          onClick={() => handleApplyToRequest(req)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:bg-slate-300 rounded-lg transition-colors"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {applySuccessId === req.id
                            ? 'Selection Submitted'
                            : 'Select Client Request & Apply'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Assigned Patients — Hourly Updates & End-of-Day Report */}
      {activeTab === 'patients' && (
        <div className="space-y-8">
          {assignedCases.length === 0 ? (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center">
              <ClipboardList className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <h2 className="text-base font-semibold text-slate-900">No Assigned Patients Yet</h2>
              <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto">
                Once a client or the agency Super Admin assigns you to a care case, you can submit
                hour-by-hour vitals and end-of-day medical reports right here.
              </p>
            </div>
          ) : (
            <>
              {/* Case Switcher & Private Address */}
              <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Active Patient Assignment
                    {activeCase && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{PATIENT_CATEGORY_LABELS[activeCase.patientCategory]}</span>
                      </>
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-1">
                    {assignedCases.length > 1 ? (
                      <select
                        value={selectedCaseId}
                        onChange={(e) => setSelectedCaseId(e.target.value)}
                        className="px-3 py-1.5 text-base font-bold border border-slate-300 rounded-lg bg-white"
                      >
                        {assignedCases.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.patientName} — {c.cityArea}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <h2 className="text-xl font-bold text-slate-900">
                        {activeCase?.patientName} ({activeCase?.patientAgeLabel})
                      </h2>
                    )}
                  </div>
                  {activeCase && (
                    <p className="text-xs text-slate-600 mt-1.5">{activeCase.careSummary}</p>
                  )}
                </div>

                {casePrivate && (
                  <div className="text-xs text-slate-700 bg-slate-50 border border-[#DCE6F7] rounded-lg p-3.5 space-y-1 shrink-0">
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <MapPin className="w-3.5 h-3.5 text-[#1E50C8]" />
                      {casePrivate.streetAddress}
                    </p>
                    <p className="flex items-center gap-1.5 font-mono">
                      <Phone className="w-3.5 h-3.5 text-[#1E50C8]" />
                      {casePrivate.emergencyPhone}
                    </p>
                    {casePrivate.doctorContact && (
                      <p className="text-slate-600">Doctor: {casePrivate.doctorContact}</p>
                    )}
                  </div>
                )}
              </div>

              {activeCase && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Hour-by-Hour Update Form */}
                  <form
                    onSubmit={handleSubmitHourlyLog}
                    className="lg:col-span-6 bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        Submit Hour-by-Hour Update
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Published immediately to the Family Panel.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          required
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Hour Slot
                        </label>
                        <select
                          value={hourSlot}
                          onChange={(e) => setHourSlot(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                        >
                          {hourSlotsForShift(activeCase?.shiftType).map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          BP (mmHg)
                        </label>
                        <input
                          type="text"
                          maxLength={24}
                          value={bloodPressure}
                          onChange={(e) => setBloodPressure(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Pulse (bpm)
                        </label>
                        <input
                          type="number"
                          min={20}
                          max={250}
                          value={pulseBpm}
                          onChange={(e) => setPulseBpm(Number(e.target.value))}
                          className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Temp (°F)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min={90}
                          max={112}
                          value={tempF}
                          onChange={(e) => setTempF(Number(e.target.value))}
                          className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          SpO2 (%)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={100}
                          value={spo2}
                          onChange={(e) => setSpo2(Number(e.target.value))}
                          className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Sugar (mmol/L)
                        </label>
                        <input
                          type="text"
                          maxLength={20}
                          value={bloodSugarMmol}
                          onChange={(e) => setBloodSugarMmol(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {vitalAdvisory && (
                      <div
                        className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          vitalAdvisory.recommendedFlag === 'urgent'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">
                              Clinical Threshold Advisory: {vitalAdvisory.warnings.join(' · ')}
                            </p>
                            <p className="opacity-85 mt-0.5">
                              Recommended Condition Flag:{' '}
                              <span className="font-semibold">
                                {CONDITION_FLAG_LABELS[vitalAdvisory.recommendedFlag]}
                              </span>
                            </p>
                          </div>
                        </div>
                        {conditionFlag !== vitalAdvisory.recommendedFlag && (
                          <button
                            type="button"
                            onClick={() => setConditionFlag(vitalAdvisory.recommendedFlag)}
                            className="px-3 py-1.5 text-xs font-semibold bg-white border border-current rounded-lg whitespace-nowrap shrink-0 hover:bg-white/80"
                          >
                            Apply Flag
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Medication Given
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={medicationGiven}
                          onChange={(e) => setMedicationGiven(e.target.value)}
                          placeholder="e.g., Losartan 50mg + Metformin"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Meal &amp; Hydration
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={mealHydration}
                          onChange={(e) => setMealHydration(e.target.value)}
                          placeholder="e.g., Soft khichuri + 250ml water"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Mood &amp; Mobility
                        </label>
                        <input
                          type="text"
                          maxLength={140}
                          value={moodMobility}
                          onChange={(e) => setMoodMobility(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Condition Flag
                        </label>
                        <select
                          value={conditionFlag}
                          onChange={(e) => setConditionFlag(e.target.value as ConditionFlag)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {(Object.keys(CONDITION_FLAG_LABELS) as ConditionFlag[]).map((f) => (
                            <option key={f} value={f}>
                              {CONDITION_FLAG_LABELS[f]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Hourly Care Observation Notes
                      </label>
                      <textarea
                        required
                        rows={2}
                        maxLength={500}
                        value={hourlyNotes}
                        onChange={(e) => setHourlyNotes(e.target.value)}
                        placeholder="Describe patient comfort, breathing, walking aid use, or symptoms..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    {hourlySuccess && (
                      <p className="text-xs font-medium text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] rounded-lg px-3 py-2">
                        {hourlySuccess}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={hourlySaving || activeCase.status !== 'active'}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-lg transition-colors"
                    >
                      {hourlySaving ? 'Publishing Hourly Log...' : 'Publish Hour-by-Hour Update'}
                    </button>
                  </form>

                  {/* End-of-Day Report Form */}
                  <form
                    onSubmit={handleSubmitDailyReport}
                    className="lg:col-span-6 bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4"
                  >
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        Submit End-of-Day Report
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Complete daily medical &amp; routine wrap-up for family review.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Report Date
                        </label>
                        <input
                          type="date"
                          required
                          value={reportDate}
                          onChange={(e) => setReportDate(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Overall Condition
                        </label>
                        <select
                          value={overallCondition}
                          onChange={(e) =>
                            setOverallCondition(e.target.value as OverallCondition)
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {(Object.keys(OVERALL_CONDITION_LABELS) as OverallCondition[]).map(
                            (c) => (
                              <option key={c} value={c}>
                                {OVERALL_CONDITION_LABELS[c]}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        End-of-Day Clinical &amp; Care Summary
                      </label>
                      <textarea
                        required
                        rows={3}
                        maxLength={1000}
                        value={daySummary}
                        onChange={(e) => setDaySummary(e.target.value)}
                        placeholder="Summarize overall vitals stability, mobility progress, and mood across the full shift..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Full-Day Medications Completed
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={400}
                        value={medicationsSummary}
                        onChange={(e) => setMedicationsSummary(e.target.value)}
                        placeholder="All morning, noon, and evening doses administered on schedule"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Sleep &amp; Appetite Quality
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={300}
                          value={sleepAppetite}
                          onChange={(e) => setSleepAppetite(e.target.value)}
                          placeholder="Ate 3 full meals, 2h afternoon rest"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Next Shift Handover Notes
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={nextShiftNotes}
                          onChange={(e) => setNextShiftNotes(e.target.value)}
                          placeholder="Check fasting sugar at 7 AM"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-red-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={doctorEscalation}
                        onChange={(e) => setDoctorEscalation(e.target.checked)}
                        className="rounded border-slate-300 text-red-700 focus:ring-red-700"
                      />
                      Flag family for physician consultation / follow-up
                    </label>

                    {reportSuccess && (
                      <p className="text-xs font-medium text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] rounded-lg px-3 py-2">
                        {reportSuccess}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={reportSaving || activeCase.status !== 'active'}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
                    >
                      {reportSaving ? 'Submitting Report...' : 'Submit End-of-Day Report'}
                    </button>
                  </form>
                </div>
              )}

              {/* Recent Submissions Confirmation */}
              {activeCase && (
                <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#1E50C8]" />
                    Recently Logged for {activeCase.patientName} ({caseLogs.length} hourly ·{' '}
                    {caseReports.length} daily reports)
                  </h3>
                  {caseLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No hourly updates submitted yet for this placement.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {caseLogs.slice(0, 5).map((l) => (
                        <div key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-slate-900 tabular-nums">
                            {l.logDate} {l.hourSlot}
                          </span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            BP {l.bloodPressure} · Pulse {l.pulseBpm} · Temp {l.tempF}°F · SpO2 {l.spo2}%
                          </span>
                          <span className="text-slate-700 truncate max-w-md">{l.notes}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
