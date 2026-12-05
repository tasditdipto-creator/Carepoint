import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Lock,
  Phone,
  Sparkles,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import {
  Attendance,
  CARE_ACTIVITY_LABELS,
  CareCase,
  CareCasePrivateDetails,
  CONDITION_FLAG_LABELS,
  DailyReport,
  HourlyLog,
  INTAKE_LABELS,
  MOOD_BEHAVIOR_LABELS,
  OVERALL_CONDITION_LABELS,
  PATIENT_CATEGORY_LABELS,
  SHIFT_TYPE_LABELS,
} from '../types/care';
import {
  getCareCasePrivateDetails,
  subscribeCaseDailyReports,
  subscribeCaseHourlyLogs,
  subscribeFamilyCareCases,
} from '../services/careService';
import { formatDhakaDateTime } from '../lib/time';
import { hasVitals, timeOf } from '../lib/shift';
import { subscribeCaseAttendance } from '../services/attendance';
import { CaseFamilyAccess } from './CaseFamilyAccess';
import { TodayCareCard } from './family/TodayCareCard';

interface FamilyPanelProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
}

interface DoctorAdviceResult {
  clinicalSummary: string;
  whatToDo: string[];
  whatToEat: string[];
  foodsToAvoid: string[];
  doctorWatchSigns: string[];
  recommendedCareTier: 'nurse' | 'caregiver' | 'either';
  careRequestSummary: string;
}

const AI_DOCTOR_PRESETS = [
  {
    id: 'diabetes_bp',
    label: 'Diabetes & High BP',
    parentAge: '68 yrs, Father',
    condition: 'Type 2 diabetes and controlled hypertension',
    symptoms: 'Morning sugar 8.2 mmol/L, mild fatigue after walking',
    dietaryPreference: 'Low sugar, low salt Bangladeshi home meals',
  },
  {
    id: 'post_stroke',
    label: 'Post-Stroke Recovery',
    parentAge: '74 yrs, Father',
    condition: 'Recovering at home from mild ischemic stroke with left-side weakness',
    symptoms: 'Needs support standing up and tires quickly',
    dietaryPreference: 'Soft, easy-to-swallow home meals',
  },
  {
    id: 'fever_weakness',
    label: 'Fever & Weakness',
    parentAge: '65 yrs, Mother',
    condition: 'Mild fever (100.8°F) and body ache for 2 days',
    symptoms: 'Reduced appetite and feeling dehydrated',
    dietaryPreference: 'Warm light soups, soft khichuri, fluids',
  },
  {
    id: 'arthritis',
    label: 'Arthritis & Joint Pain',
    parentAge: '71 yrs, Mother',
    condition: 'Knee osteoarthritis and morning joint stiffness',
    symptoms: 'Pain when standing up or using stairs',
    dietaryPreference: 'Fish, dal, calcium-rich balanced diet',
  },
];

export const FamilyPanel: React.FC<FamilyPanelProps> = ({ user, isAdmin, onSignIn }) => {
  const [cases, setCases] = useState<CareCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [privateDetails, setPrivateDetails] = useState<CareCasePrivateDetails | null>(null);

  const [hourlyLogs, setHourlyLogs] = useState<HourlyLog[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  // Ticks every minute so "on duty for…" and the hourly timeline stay current.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('all');

  const [chartMetric, setChartMetric] = useState<'spo2' | 'pulseBpm' | 'tempF'>('spo2');
  const [selectedChartIndex, setSelectedChartIndex] = useState<number | null>(null);

  // Post-onboarding AI Parent Doctor Advisor state
  const [aiParentAge, setAiParentAge] = useState('70 yrs, Father');
  const [aiCondition, setAiCondition] = useState(
    'Type 2 diabetes and controlled high blood pressure'
  );
  const [aiSymptoms, setAiSymptoms] = useState(
    'Mild afternoon fatigue and occasional knee stiffness'
  );
  const [aiDietaryPref, setAiDietaryPref] = useState(
    'Low salt, diabetic-friendly Bangladeshi home diet'
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiAdvice, setAiAdvice] = useState<DoctorAdviceResult | null>(null);

  useEffect(() => {
    if (!user) {
      setCases([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeFamilyCareCases(user.uid, user.email || '', (list) => {
      setCases(list);
      setLoading(false);
      setSelectedCaseId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    });
    return () => unsub();
  }, [user]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  useEffect(() => {
    if (!user || !activeCase) {
      setHourlyLogs([]);
      setDailyReports([]);
      setAttendance([]);
      setPrivateDetails(null);
      return;
    }

    const viewer = { uid: user.uid, email: user.email || '', isAdmin };
    const unsubLogs = subscribeCaseHourlyLogs(activeCase, viewer, setHourlyLogs);
    const unsubReports = subscribeCaseDailyReports(activeCase, viewer, setDailyReports);
    const unsubAttendance = subscribeCaseAttendance(activeCase, viewer, setAttendance);
    // Address, emergency phone and doctor contact are visible only to the family member who
    // booked the care and to Carepoint staff — not to invited viewers.
    if (activeCase.clientUid === user.uid || isAdmin) {
      getCareCasePrivateDetails(activeCase.id)
        .then(setPrivateDetails)
        .catch(() => setPrivateDetails(null));
    } else {
      setPrivateDetails(null);
    }

    return () => {
      unsubLogs();
      unsubReports();
      unsubAttendance();
    };
  }, [user, activeCase, isAdmin]);

  useEffect(() => {
    if (activeCase) {
      setAiParentAge(`${activeCase.patientName} (${activeCase.patientAgeLabel})`);
      if (latestLogRefCondition(activeCase)) {
        setAiCondition(latestLogRefCondition(activeCase));
      }
    }
  }, [activeCase]);

  const handleAskAiDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError('');
    if (aiCondition.trim().length < 3) {
      setAiError('Please enter your parent’s condition or care concern (at least 3 characters).');
      return;
    }

    if (!user) return;
    setAiLoading(true);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/ai-doctor-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          parentAge: aiParentAge,
          condition: aiCondition,
          symptoms: aiSymptoms,
          dietaryPreference: aiDietaryPref,
        }),
      });
      // Until the server is switched on (Firebase Blaze plan), /api isn't available on the live site.
      const isJson = (response.headers.get('content-type') || '').includes('application/json');
      if (!isJson || response.status === 404) {
        throw new Error(
          'The AI Care Assistant is coming soon. Your nurse or caregiver and Carepoint\'s care team can help in the meantime.'
        );
      }
      const payload = (await response.json()) as Partial<DoctorAdviceResult> & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to reach AI Parent Doctor service.');
      }
      if (
        !payload.clinicalSummary ||
        !Array.isArray(payload.whatToDo) ||
        !Array.isArray(payload.whatToEat) ||
        !Array.isArray(payload.doctorWatchSigns)
      ) {
        throw new Error('AI Doctor response format was incomplete. Please try again.');
      }
      setAiAdvice({
        clinicalSummary: payload.clinicalSummary,
        whatToDo: payload.whatToDo,
        whatToEat: payload.whatToEat,
        foodsToAvoid: Array.isArray(payload.foodsToAvoid) ? payload.foodsToAvoid : [],
        doctorWatchSigns: payload.doctorWatchSigns,
        recommendedCareTier: payload.recommendedCareTier || 'either',
        careRequestSummary: payload.careRequestSummary || aiCondition,
      });
    } catch (err) {
      setAiAdvice(null);
      setAiError(
        err instanceof Error ? err.message : 'Unable to generate AI Parent Doctor guidance right now.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    hourlyLogs.forEach((l) => dates.add(l.logDate));
    dailyReports.forEach((r) => dates.add(r.reportDate));
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }, [hourlyLogs, dailyReports]);

  const filteredLogs = useMemo(() => {
    if (selectedDateFilter === 'all') return hourlyLogs;
    return hourlyLogs.filter((l) => l.logDate === selectedDateFilter);
  }, [hourlyLogs, selectedDateFilter]);

  const filteredReports = useMemo(() => {
    if (selectedDateFilter === 'all') return dailyReports;
    return dailyReports.filter((r) => r.reportDate === selectedDateFilter);
  }, [dailyReports, selectedDateFilter]);

  /** Newest hourly update that has vital signs (caregivers don't measure every hour). */
  const latestLog = useMemo(() => hourlyLogs.find(hasVitals) ?? null, [hourlyLogs]);

  // Chronological logs for interactive SVG vital trend plotting (oldest -> newest)
  const chronologicalLogs = useMemo(() => {
    // Only hours where this vital sign was measured (0 = not checked).
    const metricOf = (l: HourlyLog) =>
      chartMetric === 'spo2' ? l.spo2 : chartMetric === 'pulseBpm' ? l.pulseBpm : l.tempF;
    return [...filteredLogs].filter((l) => metricOf(l) > 0).reverse().slice(-14);
  }, [filteredLogs, chartMetric]);

  useEffect(() => {
    if (chronologicalLogs.length > 0) {
      setSelectedChartIndex(chronologicalLogs.length - 1);
    } else {
      setSelectedChartIndex(null);
    }
  }, [chronologicalLogs.length, selectedDateFilter, selectedCaseId]);

  const chartSeries = useMemo(() => {
    if (chronologicalLogs.length === 0) return null;
    const width = 640;
    const height = 160;
    const padX = 28;
    const padY = 22;

    const values = chronologicalLogs.map((l) =>
      chartMetric === 'spo2' ? l.spo2 : chartMetric === 'pulseBpm' ? l.pulseBpm : l.tempF
    );
    const defaultMin = chartMetric === 'spo2' ? 90 : chartMetric === 'pulseBpm' ? 50 : 96;
    const defaultMax = chartMetric === 'spo2' ? 100 : chartMetric === 'pulseBpm' ? 120 : 103;
    const minVal = Math.min(defaultMin, ...values);
    const maxVal = Math.max(defaultMax, ...values);
    const span = Math.max(1, maxVal - minVal);

    const points = chronologicalLogs.map((log, idx) => {
      const val =
        chartMetric === 'spo2' ? log.spo2 : chartMetric === 'pulseBpm' ? log.pulseBpm : log.tempF;
      const x =
        chronologicalLogs.length === 1
          ? width / 2
          : padX + (idx / (chronologicalLogs.length - 1)) * (width - padX * 2);
      const y = height - padY - ((val - minVal) / span) * (height - padY * 2);
      return { x, y, val, log };
    });

    const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPoints = `${points[0].x.toFixed(1)},${height - padY} ${polylinePoints} ${points[
      points.length - 1
    ].x.toFixed(1)},${height - padY}`;

    return { width, height, points, polylinePoints, areaPoints, minVal, maxVal };
  }, [chronologicalLogs, chartMetric]);

  const handleDownloadSummary = () => {
    if (!activeCase) return;
    const lines: string[] = [
      'CAREPOINT — FAMILY CLINICAL CARE SUMMARY',
      '===========================================',
      `Patient: ${activeCase.patientName} (${activeCase.patientAgeLabel})`,
      `Category: ${PATIENT_CATEGORY_LABELS[activeCase.patientCategory]}`,
      `Location: ${activeCase.cityArea}`,
      `Assigned Staff: ${activeCase.assignedWorkerName} (${
        activeCase.assignedWorkerType === 'nurse' ? 'Registered Nurse' : 'Trained Caregiver'
      })`,
      `Shift: ${SHIFT_TYPE_LABELS[activeCase.shiftType]}`,
      privateDetails?.doctorContact ? `Doctor Contact: ${privateDetails.doctorContact}` : '',
      `Filter Period: ${selectedDateFilter === 'all' ? 'All Recorded Dates' : selectedDateFilter}`,
      `Generated: ${formatDhakaDateTime()}`,
      '',
      '--- HOUR-BY-HOUR VITALS & OBSERVATIONS ---',
    ].filter(Boolean);

    if (filteredLogs.length === 0) {
      lines.push('No hourly logs recorded for this period.');
    } else {
      filteredLogs.forEach((l) => {
        lines.push(
          `[${l.logDate} ${l.hourSlot}]${l.activity ? ` ${l.activity} |` : ''} Flag: ${
            CONDITION_FLAG_LABELS[l.conditionFlag]
          } | ${
            hasVitals(l)
              ? `BP: ${l.bloodPressure || '-'} | Pulse: ${l.pulseBpm || '-'} | Temp: ${
                  l.tempF || '-'
                } F | SpO2: ${l.spo2 || '-'}% | Sugar: ${l.bloodSugarMmol || '-'}`
              : 'Vitals not checked'
          }`
        );
        lines.push(`  Medication: ${l.medicationGiven || 'None'}`);
        lines.push(`  Meal & Fluids: ${l.mealHydration || 'Recorded'}`);
        lines.push(`  Notes: ${l.notes}`);
      });
    }

    lines.push('', '--- END-OF-DAY MEDICAL REPORTS ---');
    if (filteredReports.length === 0) {
      lines.push('No end-of-day reports filed for this period.');
    } else {
      filteredReports.forEach((r) => {
        lines.push(
          `[${r.reportDate}] Condition: ${OVERALL_CONDITION_LABELS[r.overallCondition]} | Staff: ${
            r.workerName
          }${r.doctorEscalation ? ' | DOCTOR CONSULTATION FLAGGED' : ''}`
        );
        lines.push(`  Summary: ${r.daySummary}`);
        lines.push(`  Medications: ${r.medicationsSummary}`);
        lines.push(`  Sleep & Appetite: ${r.sleepAppetite}`);
        if (r.moodBehavior) lines.push(`  Mood & Behavior: ${MOOD_BEHAVIOR_LABELS[r.moodBehavior]}`);
        if (r.foodWaterIntake) lines.push(`  Food & Water: ${INTAKE_LABELS[r.foodWaterIntake]}`);
        if (r.activities?.length) {
          lines.push(
            `  Activities: ${r.activities
              .map((a) => (a === 'other' && r.activitiesOther ? r.activitiesOther : CARE_ACTIVITY_LABELS[a]))
              .join(', ')}`
          );
        }
        if (r.incident) lines.push(`  Incident: ${r.incidentDetails}`);
        if (r.nextShiftNotes) lines.push(`  Next Shift Plan: ${r.nextShiftNotes}`);
      });
    }

    lines.push('', '--- ATTENDANCE ---');
    const shownAttendance =
      selectedDateFilter === 'all'
        ? attendance
        : attendance.filter((a) => a.shiftDate === selectedDateFilter);
    if (shownAttendance.length === 0) {
      lines.push('No check-ins for this period.');
    } else {
      shownAttendance.forEach((a) => {
        lines.push(
          `[${a.shiftDate}] ${a.workerName} | In: ${timeOf(a.checkInAt)} | Out: ${timeOf(a.checkOutAt)}`
        );
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = activeCase.patientName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `carepoint-${safeName}-report-${selectedDateFilter}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="bg-white border border-[#DCE6F7] rounded-xl p-10">
          <Lock className="w-8 h-8 text-[#1E50C8] mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Family Care Monitor
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Sign in with your Google account to check your parent&apos;s or child&apos;s
            hour-by-hour vitals, meals, medication logs, and end-of-day nurse reports.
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
          <p className="text-xs font-medium text-[#1E50C8]">Family Panel</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Live Patient Condition &amp; Daily Care Reports
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time hour-by-hour updates and signed end-of-day summaries from your assigned
            caregiver or nurse.
          </p>
        </div>

        {cases.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {cases.length > 1 && (
              <select
                aria-label="Select patient care case"
                value={selectedCaseId}
                onChange={(e) => setSelectedCaseId(e.target.value)}
                className="px-3.5 py-2 text-sm bg-white border border-[#C9DAFB] rounded-xl font-medium text-slate-900"
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.patientName} ({c.cityArea})
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Filter reports by date"
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              className="px-3.5 py-2 text-sm font-mono bg-white border border-[#C9DAFB] rounded-xl text-slate-800"
            >
              <option value="all">All Recorded Dates</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {activeCase && (
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download Clinical Summary
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-56 bg-white border border-[#DCE6F7] rounded-xl animate-pulse" />
      ) : !activeCase ? (
        <div className="bg-white border border-[#DCE6F7] rounded-xl p-12 text-center max-w-2xl mx-auto">
          <Activity className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900">
            No Active Family Care Cases Linked Yet
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Once your care request is matched with a verified nurse or caregiver—or a family member
            adds <span className="font-mono">{user.email}</span> to an active case—live hourly
            vitals and end-of-day reports will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Today: has the caregiver arrived, and which hours have updates */}
          <TodayCareCard
            careCase={activeCase}
            attendance={attendance}
            logs={hourlyLogs}
            now={now}
          />

          {/* Patient Summary & Latest Vitals Snapshot */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">
                    {PATIENT_CATEGORY_LABELS[activeCase.patientCategory]}
                    <span aria-hidden="true"> · </span>
                    {activeCase.patientAgeLabel}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">
                    {activeCase.patientName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{activeCase.cityArea}</p>
                </div>
                <span className="text-xs font-semibold text-[#1E50C8] bg-[#EBF2FF] border border-[#C9DAFB] px-2.5 py-1 rounded capitalize">
                  {activeCase.status}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-2">
                <p>
                  <span className="font-medium text-slate-800">Assigned Professional:</span>{' '}
                  {activeCase.assignedWorkerName} (
                  {activeCase.assignedWorkerType === 'nurse'
                    ? 'Registered Nurse'
                    : 'Trained Caregiver'}
                  )
                </p>
                <p>
                  <span className="font-medium text-slate-800">Shift:</span>{' '}
                  {SHIFT_TYPE_LABELS[activeCase.shiftType]}
                </p>
                {privateDetails && (
                  <>
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono tabular-nums">
                        {privateDetails.emergencyPhone}
                      </span>
                    </p>
                    {privateDetails.doctorContact && (
                      <p className="flex items-center gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                        <span>Doctor: {privateDetails.doctorContact}</span>
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Latest Vitals Grid — Precision Obsidian Telemetry */}
            <div className="lg:col-span-7 bg-obsidian-grid text-white border border-[#1E3B7E] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <p className="text-[11px] font-mono text-sky-300 tracking-wide">
                    Live Telemetry Readout
                  </p>
                  <h3 className="font-display text-lg font-bold text-white mt-0.5">
                    Latest Hourly Vitals Snapshot
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {latestLog
                      ? `Updated ${latestLog.logDate} at ${latestLog.hourSlot} by ${latestLog.workerName}`
                      : 'Awaiting first hourly entry from assigned caregiver'}
                  </p>
                </div>
                {latestLog && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg border ${
                      latestLog.conditionFlag === 'urgent'
                        ? 'text-red-200 bg-red-950/60 border-red-400/40'
                        : latestLog.conditionFlag === 'attention'
                        ? 'text-amber-200 bg-amber-950/60 border-amber-400/40'
                        : 'text-sky-200 bg-blue-950/60 border-sky-400/35'
                    }`}
                  >
                    {latestLog.conditionFlag === 'normal' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {CONDITION_FLAG_LABELS[latestLog.conditionFlag]}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-white/10">
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-[11px] text-white/60">Blood Pressure</p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-white tabular-nums mt-1">
                    {latestLog?.bloodPressure || '—'}
                  </p>
                </div>
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-[11px] text-white/60">Pulse</p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-sky-300 tabular-nums mt-1">
                    {latestLog?.pulseBpm ? `${latestLog.pulseBpm} bpm` : '—'}
                  </p>
                </div>
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-[11px] text-white/60">Temperature</p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-white tabular-nums mt-1">
                    {latestLog?.tempF ? `${latestLog.tempF} °F` : '—'}
                  </p>
                </div>
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-[11px] text-white/60">SpO2</p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-sky-300 tabular-nums mt-1">
                    {latestLog?.spo2 ? `${latestLog.spo2}%` : '—'}
                  </p>
                </div>
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-[11px] text-white/60">Blood Sugar</p>
                  <p className="font-mono text-base sm:text-lg font-semibold text-white tabular-nums mt-1">
                    {latestLog?.bloodSugarMmol || '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive SVG Hourly Vitals Trend Chart */}
          <div className="bg-white border border-[#DCE6F7] rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold text-[#1E50C8] tracking-wide">
                  Vitals Trajectory
                </p>
                <h3 className="font-display text-lg font-bold text-slate-950 mt-0.5">
                  Hourly Trend Analysis ({chronologicalLogs.length} logged points)
                </h3>
              </div>

              <div className="inline-flex items-center p-1 bg-stone-100 border border-[#DCE6F7] rounded-xl self-start">
                {(
                  [
                    { id: 'spo2', label: 'SpO2 (%)' },
                    { id: 'pulseBpm', label: 'Pulse (bpm)' },
                    { id: 'tempF', label: 'Temp (°F)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMetric(m.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      chartMetric === m.id
                        ? 'bg-white text-slate-950 border border-[#DCE6F7]'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {!chartSeries ? (
              <div className="p-8 bg-stone-50 border border-stone-200/80 rounded-xl text-center text-xs text-slate-600">
                Hourly trend curves render automatically once the assigned nurse or caregiver submits
                entries for this patient.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 bg-[#0B1F52] rounded-xl p-4 border border-[#1E3B7E]">
                  <svg
                    viewBox={`0 0 ${chartSeries.width} ${chartSeries.height}`}
                    className="w-full h-40 overflow-visible"
                    role="img"
                    aria-label="Hourly patient vitals trend chart"
                  >
                    <defs>
                      <linearGradient id="vitalAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="28"
                      y1="22"
                      x2={chartSeries.width - 28}
                      y2="22"
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="28"
                      y1={chartSeries.height / 2}
                      x2={chartSeries.width - 28}
                      y2={chartSeries.height / 2}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="28"
                      y1={chartSeries.height - 22}
                      x2={chartSeries.width - 28}
                      y2={chartSeries.height - 22}
                      stroke="rgba(255,255,255,0.12)"
                    />

                    {chartSeries.points.length > 1 && (
                      <>
                        <polygon points={chartSeries.areaPoints} fill="url(#vitalAreaGrad)" />
                        <polyline
                          fill="none"
                          stroke="#38BDF8"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={chartSeries.polylinePoints}
                        />
                      </>
                    )}

                    {chartSeries.points.map((pt, idx) => {
                      const isSelected = selectedChartIndex === idx;
                      return (
                        <g
                          key={pt.log.id}
                          className="cursor-pointer"
                          onClick={() => setSelectedChartIndex(idx)}
                          onMouseEnter={() => setSelectedChartIndex(idx)}
                        >
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSelected ? 6 : 4}
                            fill={isSelected ? '#FFFFFF' : '#38BDF8'}
                            stroke="#0B1F52"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/60 mt-1 px-2">
                    <span>
                      Range: {chartSeries.minVal} – {chartSeries.maxVal}{' '}
                      {chartMetric === 'spo2' ? '%' : chartMetric === 'pulseBpm' ? 'bpm' : '°F'}
                    </span>
                    <span>Hover or click a point to inspect hour notes</span>
                  </div>
                </div>

                <div className="lg:col-span-4 p-4 bg-stone-50 border border-[#DCE6F7] rounded-xl space-y-2.5 text-xs">
                  {selectedChartIndex !== null && chartSeries.points[selectedChartIndex] ? (
                    (() => {
                      const sel = chartSeries.points[selectedChartIndex];
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-semibold text-[#1E50C8]">
                              {sel.log.logDate} · {sel.log.hourSlot}
                            </span>
                            <span className="font-mono font-bold text-slate-950">
                              {sel.val}
                              {chartMetric === 'spo2'
                                ? '%'
                                : chartMetric === 'pulseBpm'
                                ? ' bpm'
                                : ' °F'}
                            </span>
                          </div>
                          <p className="font-mono text-slate-700">
                            BP {sel.log.bloodPressure || '—'} · Sugar{' '}
                            {sel.log.bloodSugarMmol || '—'}
                          </p>
                          <p className="text-slate-600 leading-relaxed line-clamp-3">
                            {sel.log.notes}
                          </p>
                        </>
                      );
                    })()
                  ) : null}
                </div>
              </div>
            )}
          </div>

          {/* Family Access Sharing (Client Owner Only) */}
          {activeCase.clientUid === user.uid && (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-5">
              <CaseFamilyAccess
                careCase={activeCase}
                myEmail={user.email || ''}
                inviterName={user.displayName || activeCase.clientName || 'Your family member'}
              />
            </div>
          )}

          {/* Hour-by-Hour Feed & End-of-Day Reports Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Hour-by-Hour Timeline */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Hour-by-Hour Care Timeline
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {filteredLogs.length} entries
                </span>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="bg-white border border-[#DCE6F7] rounded-xl p-8 text-center text-sm text-slate-600">
                  No hourly updates logged for this date yet. Updates submitted by{' '}
                  {activeCase.assignedWorkerName} appear here in real time.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredLogs.map((log) => (
                    <article
                      key={log.id}
                      className="bg-white border border-[#DCE6F7] rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-[#1E50C8]" />
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {log.logDate} · {log.hourSlot}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>By {log.workerName}</span>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                            log.conditionFlag === 'urgent'
                              ? 'text-red-800 bg-red-50 border-red-200'
                              : log.conditionFlag === 'attention'
                              ? 'text-amber-800 bg-amber-50 border-amber-200'
                              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          }`}
                        >
                          {CONDITION_FLAG_LABELS[log.conditionFlag]}
                        </span>
                      </div>

                      {log.activity && (
                        <h4 className="text-base font-semibold text-[#0B1F52]">{log.activity}</h4>
                      )}

                      {hasVitals(log) ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2.5 px-3 bg-slate-50 border border-slate-100 rounded-lg text-xs">
                        <div>
                          <span className="text-slate-500 block">BP</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {log.bloodPressure || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Pulse</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {log.pulseBpm ? `${log.pulseBpm} bpm` : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Temp</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {log.tempF ? `${log.tempF} °F` : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">SpO2 / Sugar</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {log.spo2 ? `${log.spo2}%` : '—'}{' '}
                            {log.bloodSugarMmol ? `/ ${log.bloodSugarMmol}` : ''}
                          </span>
                        </div>
                      </div>
                      ) : (
                        <p className="text-xs text-slate-500">Vital signs not checked this hour.</p>
                      )}

                      {(log.medicationGiven || log.mealHydration) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                          {log.medicationGiven && (
                            <p>
                              <span className="font-semibold text-slate-900">Medicine:</span>{' '}
                              {log.medicationGiven}
                            </p>
                          )}
                          {log.mealHydration && (
                            <p>
                              <span className="font-semibold text-slate-900">Food &amp; water:</span>{' '}
                              {log.mealHydration}
                            </p>
                          )}
                        </div>
                      )}

                      {log.moodMobility && (
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-900">Mood &amp; movement:</span>{' '}
                          {log.moodMobility}
                        </p>
                      )}
                      <p className="text-sm text-slate-800 leading-relaxed pt-2 border-t border-slate-100">
                        {log.notes}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* End-of-Day Reports */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  End-of-Day Medical Reports
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {filteredReports.length} reports
                </span>
              </div>

              {filteredReports.length === 0 ? (
                <div className="bg-white border border-[#DCE6F7] rounded-xl p-8 text-center text-sm text-slate-600">
                  No end-of-day reports filed yet. At the close of each shift, your caregiver
                  submits a complete daily condition wrap-up here.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredReports.map((rep) => (
                    <article
                      key={rep.id}
                      className="bg-white border border-[#DCE6F7] rounded-xl p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <Calendar className="w-3.5 h-3.5 text-[#1E50C8]" />
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {rep.reportDate}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{rep.workerName}</span>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                            rep.overallCondition === 'critical'
                              ? 'text-red-800 bg-red-50 border-red-200'
                              : rep.overallCondition === 'needs_review'
                              ? 'text-amber-800 bg-amber-50 border-amber-200'
                              : 'text-[#1E50C8] bg-[#EBF2FF] border-[#C9DAFB]'
                          }`}
                        >
                          {OVERALL_CONDITION_LABELS[rep.overallCondition]}
                        </span>
                      </div>

                      {(rep.moodBehavior || rep.foodWaterIntake) && (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          {rep.moodBehavior && (
                            <div className="p-2.5 bg-[#F5F8FE] border border-[#E3EBF8] rounded-lg">
                              <span className="block text-slate-500">Mood &amp; behavior</span>
                              <span className="font-semibold text-slate-900">
                                {MOOD_BEHAVIOR_LABELS[rep.moodBehavior]}
                              </span>
                            </div>
                          )}
                          {rep.foodWaterIntake && (
                            <div className="p-2.5 bg-[#F5F8FE] border border-[#E3EBF8] rounded-lg">
                              <span className="block text-slate-500">Food &amp; water</span>
                              <span className="font-semibold text-slate-900">
                                {INTAKE_LABELS[rep.foodWaterIntake]}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {rep.activities && rep.activities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {rep.activities.map((a) => (
                            <span
                              key={a}
                              className="text-xs text-[#1E50C8] bg-[#EBF2FF] border border-[#C9DAFB] px-2 py-0.5 rounded-full"
                            >
                              {a === 'other' && rep.activitiesOther
                                ? rep.activitiesOther
                                : CARE_ACTIVITY_LABELS[a]}
                            </span>
                          ))}
                        </div>
                      )}

                      {rep.incident && (
                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                          <span className="font-semibold">Incident: </span>
                          {rep.incidentDetails}
                        </div>
                      )}

                      {rep.doctorEscalation && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          Doctor consultation recommended based on today&apos;s observations.
                        </div>
                      )}

                      <div>
                        <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          Daily Clinical Summary
                        </p>
                        <p className="text-sm text-slate-700 leading-relaxed">{rep.daySummary}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-700">
                        <p>
                          <span className="font-semibold text-slate-900">Medications:</span>{' '}
                          {rep.medicationsSummary}
                        </p>
                        <p>
                          <span className="font-semibold text-slate-900">Sleep &amp; Appetite:</span>{' '}
                          {rep.sleepAppetite}
                        </p>
                        {rep.nextShiftNotes && (
                          <p>
                            <span className="font-semibold text-slate-900">Next Shift Plan:</span>{' '}
                            {rep.nextShiftNotes}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Post-Onboarding Unlocked Feature: AI Parent Doctor & Diet Advisor */}
      <section className="bg-white border border-[#DCE6F7] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DCE6F7] pb-5">
          <div>
            <p className="text-xs font-semibold text-[#1E50C8] flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4" />
              Unlocked for Onboarded Families
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F52] tracking-tight mt-1">
              AI Parent Doctor &amp; Nutrition Advisor
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
            Ask our AI physician advisor what your parent should do today, what Bangladeshi home
            foods to eat or limit, and which warning signs require an immediate doctor visit.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <form onSubmit={handleAskAiDoctor} className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {AI_DOCTOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAiParentAge(preset.parentAge);
                    setAiCondition(preset.condition);
                    setAiSymptoms(preset.symptoms);
                    setAiDietaryPref(preset.dietaryPreference);
                    setAiError('');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    aiCondition === preset.condition
                      ? 'bg-[#0B1F52] text-white border-[#0B1F52]'
                      : 'bg-[#F5F8FE] text-[#0B1F52] border-[#C9DAFB] hover:bg-[#EBF2FF]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Parent Name / Age
              </label>
              <input
                type="text"
                maxLength={50}
                value={aiParentAge}
                onChange={(e) => setAiParentAge(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Condition or Care Concern
              </label>
              <textarea
                rows={2}
                required
                maxLength={500}
                value={aiCondition}
                onChange={(e) => setAiCondition(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Recent Symptoms or Vitals (Optional)
              </label>
              <input
                type="text"
                maxLength={400}
                value={aiSymptoms}
                onChange={(e) => setAiSymptoms(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dietary Preference (Optional)
              </label>
              <input
                type="text"
                maxLength={160}
                value={aiDietaryPref}
                onChange={(e) => setAiDietaryPref(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F7FAFF] border border-[#C9DAFB] rounded-xl text-[#0B1F52]"
              />
            </div>

            <button
              type="submit"
              disabled={aiLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E50C8] hover:bg-[#1740A6] disabled:opacity-60 rounded-xl transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {aiLoading ? 'Consulting AI Doctor...' : 'Ask AI Doctor: What to Do & Eat'}
            </button>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Supports daily home care planning and meals; does not replace an in-person licensed
              BMDC physician or emergency care.
            </p>
          </form>

          <div className="lg:col-span-7 bg-[#F5F8FE] border border-[#DCE6F7] rounded-xl p-5 sm:p-6 space-y-4">
            {aiError && (
              <div
                role="alert"
                className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}

            {aiLoading ? (
              <div className="space-y-3 py-4">
                <p className="text-xs font-semibold text-[#0B1F52]">
                  Generating parent care actions and Bangladeshi home meal plan...
                </p>
                <div className="h-24 bg-white border border-[#DCE6F7] rounded-xl animate-pulse" />
              </div>
            ) : aiAdvice ? (
              <div className="space-y-4">
                <div className="bg-white border border-[#C9DAFB] rounded-xl p-4 space-y-1.5">
                  <p className="text-xs font-bold text-[#1E50C8]">AI Doctor Summary</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{aiAdvice.clinicalSummary}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white border border-[#DCE6F7] rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#0B1F52] flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#1E50C8]" />
                      What to Do Today
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {aiAdvice.whatToDo.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1E50C8] shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white border border-[#DCE6F7] rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#0B1F52] flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-emerald-600" />
                      What to Eat &amp; Drink
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {aiAdvice.whatToEat.map((meal, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{meal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {aiAdvice.foodsToAvoid.length > 0 && (
                  <div className="bg-white border border-[#DCE6F7] rounded-xl p-3.5 text-xs text-slate-600">
                    <span className="font-bold text-[#0B1F52]">Limit / Avoid: </span>
                    {aiAdvice.foodsToAvoid.join(' · ')}
                  </div>
                )}

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                    When to Contact a Doctor Immediately
                  </h3>
                  <ul className="space-y-1 text-xs text-amber-900/90">
                    {aiAdvice.doctorWatchSigns.map((sign, i) => (
                      <li key={i}>• {sign}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-600 space-y-2 py-4">
                <p className="font-semibold text-[#0B1F52]">
                  Welcome to Your Family AI Parent Doctor Advisor
                </p>
                <p className="leading-relaxed">
                  Select a condition preset or enter your parent&apos;s current symptoms on the left
                  to receive practical daily care guidance, Bangladeshi home diet plans, and
                  doctor watch-signs.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

function latestLogRefCondition(activeCase: CareCase): string {
  return `${PATIENT_CATEGORY_LABELS[activeCase.patientCategory]} home care support`;
}
