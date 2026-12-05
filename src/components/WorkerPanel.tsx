import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BriefcaseMedical,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  MapPin,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  BANGLADESH_AREAS,
  CareCase,
  CareCasePrivateDetails,
  Attendance,
  CareRequest,
  DailyReport,
  HourlyLog,
  OVERALL_CONDITION_LABELS,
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
import { checkIn, checkOut, subscribeCaseAttendance } from '../services/attendance';
import { friendlyErrorMessage } from '../firebase';
import { formatRequestPrice, RequestPlanDetails } from './RequestPlanDetails';
import { dhakaDateIso } from '../lib/time';
import { currentShift, ShiftSlot } from '../lib/shift';
import { WORKER_SECTIONS, WorkerSection } from './worker/sections';
import { WorkerOverview } from './worker/WorkerOverview';
import { AssignmentDetails } from './worker/AssignmentCards';
import { AttendanceHistory, AttendanceOverview, CheckInCard } from './worker/AttendanceWidgets';
import { HourlyUpdateForm } from './worker/HourlyUpdateForm';
import { HourlyTimeline } from './worker/HourlyTimeline';
import { DailyReportForm } from './worker/DailyReportForm';
import { Card, CardHeader, Pill } from './worker/ui';

interface WorkerPanelProps {
  user: User | null;
  /** Set when the super admin invited this person by email. */
  workerInvite?: WorkerInvite | null;
  onSignIn: () => void;
}

export const WorkerPanel: React.FC<WorkerPanelProps> = ({
  user,
  workerInvite = null,
  onSignIn,
}) => {
  const [section, setSection] = useState<WorkerSection>('overview');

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

  // Daily work: attendance, hourly updates, daily report
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [attendanceError, setAttendanceError] = useState('');
  const [presetSlot, setPresetSlot] = useState<ShiftSlot | null>(null);
  // Ticks every minute so the timeline and "on duty for…" stay current.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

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

  useEffect(() => {
    if (!user || !activeCase) {
      setCasePrivate(null);
      setCaseLogs([]);
      setCaseReports([]);
      setAttendance([]);
      return;
    }
    const viewer = { uid: user.uid, email: user.email || '', isAdmin: false };
    getCareCasePrivateDetails(activeCase.id).then(setCasePrivate);
    const u1 = subscribeCaseHourlyLogs(activeCase, viewer, setCaseLogs);
    const u2 = subscribeCaseDailyReports(activeCase, viewer, setCaseReports);
    const u3 = subscribeCaseAttendance(activeCase, viewer, setAttendance);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user, activeCase]);

  // New workers start on their profile; everyone else on the overview.
  useEffect(() => {
    if (!profileLoading && !profile) setSection('profile');
  }, [profileLoading, profile]);

  const today = dhakaDateIso(now);
  const { todayRecord, openShift } = useMemo(
    () =>
      activeCase
        ? currentShift(attendance, activeCase.shiftType, today)
        : { todayRecord: null, openShift: null },
    [activeCase, attendance, today]
  );
  /** Date of the shift being worked now (night shifts can start yesterday). */
  const shiftDate = openShift?.shiftDate ?? today;
  const workerName = profile?.fullName || user?.displayName || 'Caregiver';

  const handleCheckIn = useCallback(async () => {
    if (!user || !activeCase) return;
    setAttendanceError('');
    setAttendanceBusy(true);
    try {
      await checkIn({
        careCase: activeCase,
        workerUid: user.uid,
        workerName,
        shiftDate: dhakaDateIso(),
      });
    } catch (err) {
      setAttendanceError(friendlyErrorMessage(err));
    } finally {
      setAttendanceBusy(false);
    }
  }, [user, activeCase, workerName]);

  const handleCheckOut = useCallback(async () => {
    if (!activeCase || !openShift) return;
    setAttendanceError('');
    setAttendanceBusy(true);
    try {
      await checkOut(activeCase, openShift);
    } catch (err) {
      setAttendanceError(friendlyErrorMessage(err));
    } finally {
      setAttendanceBusy(false);
    }
  }, [activeCase, openShift]);

  const goToSlot = (slot: ShiftSlot) => {
    setPresetSlot(slot);
    setSection('hourly');
  };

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
      setProfileErr(
        'Please write at least 10 characters describing your caregiving or nursing experience.'
      );
      return;
    }
    if (phone.trim().length < 6 || nidRef.trim().length < 4 || fullAddress.trim().length < 4) {
      setProfileErr(
        'Phone number, NID reference, and residential address are required for agency KYC verification.'
      );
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

  const statusBadge = profile ? (
    profile.verificationStatus === 'verified' ? (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
        <ShieldCheck className="w-3.5 h-3.5" />
        Verified
      </span>
    ) : (
      <span
        className={`inline-flex items-center gap-1 text-xs font-semibold ${
          profile.verificationStatus === 'suspended' ? 'text-red-700' : 'text-amber-700'
        }`}
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        {profile.verificationStatus === 'suspended' ? 'On hold' : 'Waiting for verification'}
      </span>
    )
  ) : (
    <span className="text-xs text-slate-500">Profile not filled in</span>
  );

  const roleLabel = profile ? WORKER_TYPE_LABELS[profile.workerType] : 'Nurse / Caregiver';
  const firstName = (profile?.fullName || user.displayName || 'there').split(' ')[0];

  // Sections that need a patient show this until one is assigned.
  const noAssignment = (
    <Card className="p-8 text-center">
      <ClipboardList className="w-8 h-8 text-slate-400 mx-auto mb-3" />
      <h2 className="text-base font-semibold text-slate-900">No patient assigned yet</h2>
      <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto">
        When Carepoint assigns you to a family, you check in, send hourly updates and the daily
        report from here.
      </p>
      <button
        type="button"
        onClick={() => setSection(profile ? 'jobs' : 'profile')}
        className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl"
      >
        {profile ? 'Find care requests' : 'Fill in my profile'}
      </button>
    </Card>
  );

  const caseSwitcher =
    assignedCases.length > 1 ? (
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <span className="font-medium">Patient:</span>
        <select
          value={selectedCaseId}
          onChange={(e) => setSelectedCaseId(e.target.value)}
          className="px-3 py-2 text-sm font-semibold border border-[#C9DAFB] rounded-lg bg-white"
        >
          {assignedCases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.patientName} · {c.cityArea}
            </option>
          ))}
        </select>
      </label>
    ) : null;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 lg:py-8">
      <div className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        {/* Sidebar (computer) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-5">
            <div className="flex items-center gap-3 px-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover"
                />
              ) : (
                <span className="w-11 h-11 rounded-full bg-[#EBF2FF] text-[#1E50C8] font-bold flex items-center justify-center">
                  {firstName[0]?.toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0B1F52] truncate">
                  {profile?.fullName || user.displayName}
                </p>
                <p className="text-xs text-slate-600">{roleLabel}</p>
                {statusBadge}
              </div>
            </div>
            <nav aria-label="Worker Portal" className="space-y-1">
              {WORKER_SECTIONS.map(({ id, label, icon: Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSection(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-xl transition-colors ${
                      active
                        ? 'bg-[#E4EDFD] text-[#0B1F52] font-semibold shadow-[inset_3px_0_0_#1E50C8]'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] ${active ? 'text-[#1E50C8]' : 'text-slate-500'}`}
                    />
                    {label}
                    {id === 'attendance' && openShift && (
                      <span
                        className="ml-auto w-2 h-2 rounded-full bg-emerald-500"
                        title="On duty"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
            <a
              href="tel:999"
              className="block p-4 bg-white border border-red-200 rounded-2xl hover:bg-red-50/50"
            >
              <span className="flex items-center gap-2 text-sm font-bold text-red-700">
                <PhoneCall className="w-4 h-4" />
                Emergency? Call 999
              </span>
              <span className="block text-xs text-slate-600 mt-1">
                Then tell Carepoint and the family straight away.
              </span>
            </a>
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {/* Section menu (phone) */}
          <nav
            aria-label="Worker Portal"
            className="lg:hidden -mx-4 px-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
          >
            {WORKER_SECTIONS.map(({ id, label, icon: Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 text-sm rounded-full border transition-colors ${
                    active
                      ? 'bg-[#0B1F52] text-white border-[#0B1F52]'
                      : 'bg-white text-slate-700 border-[#DCE6F7]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          {section === 'overview' && (
            <WorkerOverview
              firstName={firstName}
              workerUid={user.uid}
              workerName={workerName}
              profile={profile}
              profileLoading={profileLoading}
              careCase={activeCase}
              logs={caseLogs}
              reports={caseReports}
              attendance={attendance}
              todayRecord={todayRecord}
              openShift={openShift}
              shiftDate={shiftDate}
              today={today}
              now={now}
              checkInBusy={attendanceBusy}
              attendanceError={attendanceError}
              onCheckIn={() => void handleCheckIn()}
              onCheckOut={() => void handleCheckOut()}
              onGo={setSection}
              onPickSlot={goToSlot}
            />
          )}

          {section !== 'overview' && section !== 'jobs' && section !== 'profile' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-display text-2xl font-bold text-[#0B1F52]">
                {WORKER_SECTIONS.find((x) => x.id === section)?.label}
              </h1>
              {caseSwitcher}
            </div>
          )}

          {section === 'assignment' &&
            (activeCase ? (
              <AssignmentDetails
                careCase={activeCase}
                casePrivate={casePrivate}
                openShift={openShift}
              />
            ) : (
              noAssignment
            ))}

          {section === 'attendance' &&
            (activeCase ? (
              <div className="space-y-6">
                <CheckInCard
                  careCase={activeCase}
                  todayRecord={todayRecord}
                  openShift={openShift}
                  busy={attendanceBusy}
                  error={attendanceError}
                  now={now}
                  onCheckIn={() => void handleCheckIn()}
                  onCheckOut={() => void handleCheckOut()}
                />
                <AttendanceOverview
                  careCase={activeCase}
                  attendance={attendance}
                  todayRecord={todayRecord}
                  openShift={openShift}
                  today={today}
                  now={now}
                />
                <AttendanceHistory attendance={attendance} now={now} />
              </div>
            ) : (
              noAssignment
            ))}

          {section === 'hourly' &&
            (activeCase ? (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7">
                  <HourlyUpdateForm
                    careCase={activeCase}
                    workerUid={user.uid}
                    workerName={workerName}
                    workerType={profile?.workerType ?? activeCase.assignedWorkerType}
                    logs={caseLogs}
                    shiftDate={shiftDate}
                    onDuty={Boolean(openShift)}
                    now={now}
                    presetSlot={presetSlot}
                    checkInBusy={attendanceBusy}
                    onCheckIn={() => void handleCheckIn()}
                  />
                </div>
                <div className="xl:col-span-5">
                  <Card className="p-5 sm:p-6">
                    <CardHeader
                      icon={Clock}
                      title="This shift"
                      right={
                        openShift ? (
                          <Pill tone="green" dot>
                            Live
                          </Pill>
                        ) : (
                          <Pill tone="slate">Off duty</Pill>
                        )
                      }
                    />
                    <HourlyTimeline
                      shiftType={activeCase.shiftType}
                      shiftDate={shiftDate}
                      logs={caseLogs}
                      now={now}
                      onPickSlot={openShift ? setPresetSlot : undefined}
                      className="mt-3"
                    />
                  </Card>
                </div>
              </div>
            ) : (
              noAssignment
            ))}

          {section === 'daily' &&
            (activeCase ? (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7">
                  <DailyReportForm
                    careCase={activeCase}
                    workerUid={user.uid}
                    workerName={workerName}
                    reportDate={shiftDate}
                    reports={caseReports}
                  />
                </div>
                <div className="xl:col-span-5">
                  <PastReports reports={caseReports} />
                </div>
              </div>
            ) : (
              noAssignment
            ))}

          {/* My Profile & KYC */}
          {section === 'profile' && (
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
                    address). Once the agency Super Admin verifies your credentials, your profile
                    appears to clients and you can select open client care requests.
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

          {/* Find Work: open care requests */}
          {section === 'jobs' && (
            <div className="space-y-6">
              {!profile ? (
                <div className="bg-white border border-[#DCE6F7] rounded-xl p-8 text-center">
                  <p className="text-sm text-slate-700">
                    Please register your caregiver or nurse profile in the{' '}
                    <button
                      type="button"
                      onClick={() => setSection('profile')}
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
                  <span className="font-semibold capitalize">{profile.verificationStatus}</span>.
                  Once the agency Super Admin verifies your NID and certification, you can select
                  and apply to open client care requests below.
                </div>
              ) : null}

              {openRequests.length === 0 ? (
                <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center text-sm text-slate-600">
                  No open client care requests right now. New requests submitted in the General
                  Client panel appear here immediately.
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

                          <p className="text-sm text-slate-700 mt-3 leading-relaxed">
                            {req.careNeeds}
                          </p>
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
                                value={
                                  proposedRates[req.id] ??
                                  profile?.dailyRateBdt ??
                                  (req.budgetBdt || 1500)
                                }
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
        </div>
      </div>
    </div>
  );
};

/** Daily reports already sent, newest first. */
const PastReports: React.FC<{ reports: DailyReport[] }> = ({ reports }) => (
  <Card className="p-5 sm:p-6">
    <CardHeader icon={CheckCircle2} title="Reports sent" subtitle="What the family has received." />
    {reports.length === 0 ? (
      <p className="text-sm text-slate-600 mt-4">No daily reports yet.</p>
    ) : (
      <ul className="mt-4 divide-y divide-slate-100">
        {reports.slice(0, 14).map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0B1F52]">{r.reportDate}</span>
              <Pill
                tone={
                  r.overallCondition === 'critical'
                    ? 'red'
                    : r.overallCondition === 'needs_review'
                      ? 'amber'
                      : 'green'
                }
              >
                {OVERALL_CONDITION_LABELS[r.overallCondition]}
              </Pill>
            </div>
            <p className="text-xs text-slate-600 mt-1 line-clamp-2">{r.daySummary}</p>
          </li>
        ))}
      </ul>
    )}
  </Card>
);
