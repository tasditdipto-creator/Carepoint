import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, Save } from 'lucide-react';
import {
  CARE_ACTIVITY_LABELS,
  CareActivity,
  CareCase,
  DailyReport,
  INTAKE_LABELS,
  IntakeLevel,
  MOOD_BEHAVIOR_LABELS,
  MoodBehavior,
  OVERALL_CONDITION_LABELS,
  OverallCondition,
} from '../../types/care';
import { createDailyReport } from '../../services/careService';
import { friendlyErrorMessage } from '../../firebase';
import { formatDayLabel, timeOf } from '../../lib/shift';
import { Card, CardHeader, FieldLabel, inputClass } from './ui';

interface DailyReportFormProps {
  careCase: CareCase;
  workerUid: string;
  workerName: string;
  /** The shift date this report is for. */
  reportDate: string;
  reports: DailyReport[];
}

interface Draft {
  overallCondition: OverallCondition | '';
  moodBehavior: MoodBehavior | '';
  foodWaterIntake: IntakeLevel | '';
  incident: boolean;
  incidentDetails: string;
  activities: CareActivity[];
  activitiesOther: string;
  medicationsSummary: string;
  sleepAppetite: string;
  daySummary: string;
  nextShiftNotes: string;
  doctorEscalation: boolean;
}

const EMPTY: Draft = {
  overallCondition: '',
  moodBehavior: '',
  foodWaterIntake: '',
  incident: false,
  incidentDetails: '',
  activities: [],
  activitiesOther: '',
  medicationsSummary: '',
  sleepAppetite: '',
  daySummary: '',
  nextShiftNotes: '',
  doctorEscalation: false,
};

const draftKey = (caseId: string, date: string) => `carepoint.dailyReportDraft.${caseId}.${date}`;

// Drafts stay on this phone/computer only (browser storage), never in the database.
function loadDraft(key: string): Draft | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) } : null;
  } catch {
    return null;
  }
}

/** End-of-day report: condition, mood, food and water, incidents, activities and notes. */
export const DailyReportForm: React.FC<DailyReportFormProps> = ({
  careCase,
  workerUid,
  workerName,
  reportDate,
  reports,
}) => {
  const key = draftKey(careCase.id, reportDate);
  const [d, setD] = useState<Draft>(() => loadDraft(key) ?? EMPTY);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setD(loadDraft(key) ?? EMPTY);
    setMessage('');
    setError('');
  }, [key]);

  const sentToday = useMemo(
    () => reports.find((r) => r.reportDate === reportDate) ?? null,
    [reports, reportDate]
  );

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) =>
    setD((prev) => ({ ...prev, [field]: value }));

  const toggleActivity = (a: CareActivity) =>
    setD((prev) => ({
      ...prev,
      activities: prev.activities.includes(a)
        ? prev.activities.filter((x) => x !== a)
        : [...prev.activities, a],
    }));

  const handleSaveDraft = () => {
    setError('');
    try {
      window.localStorage.setItem(key, JSON.stringify(d));
      setMessage('Draft saved on this device. You can finish it later.');
    } catch {
      setMessage('');
      setError('Could not save a draft on this device.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!d.overallCondition || !d.moodBehavior || !d.foodWaterIntake) {
      setError('Choose the general condition, mood and food & water intake.');
      return;
    }
    if (d.activities.length === 0) {
      setError('Tick at least one activity you did today.');
      return;
    }
    if (d.activities.includes('other') && d.activitiesOther.trim().length < 2) {
      setError('Write what "Other" activity you did.');
      return;
    }
    if (d.incident && d.incidentDetails.trim().length < 5) {
      setError('Describe the incident (what happened and what you did).');
      return;
    }
    if (d.medicationsSummary.trim().length < 2 || d.sleepAppetite.trim().length < 2) {
      setError('Fill in medicines today and sleep & appetite.');
      return;
    }
    if (d.daySummary.trim().length < 10) {
      setError('Write a short summary of the day for the family (at least 10 letters).');
      return;
    }
    setSaving(true);
    try {
      await createDailyReport({
        careCase,
        workerUid,
        workerName,
        reportDate,
        overallCondition: d.overallCondition,
        moodBehavior: d.moodBehavior,
        foodWaterIntake: d.foodWaterIntake,
        incident: d.incident,
        incidentDetails: d.incidentDetails,
        activities: d.activities,
        activitiesOther: d.activities.includes('other') ? d.activitiesOther : '',
        medicationsSummary: d.medicationsSummary,
        sleepAppetite: d.sleepAppetite,
        daySummary: d.daySummary,
        nextShiftNotes: d.nextShiftNotes,
        doctorEscalation: d.doctorEscalation || d.overallCondition === 'critical',
      });
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* nothing to clean up */
      }
      setD(EMPTY);
      setMessage('Daily report sent. The family can read it now.');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const disabled = careCase.status !== 'active';

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={FileText}
        title="Daily Care Report"
        subtitle={`Share a complete report about the day's care · ${formatDayLabel(reportDate)}`}
      />

      {sentToday && (
        <p className="mt-4 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          You sent this day&apos;s report at {timeOf(sentToday.createdAt)}. Send another only if
          something changed.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-5">
        <fieldset disabled={disabled} className="space-y-5 disabled:opacity-60">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <FieldLabel htmlFor="dr-cond" required>
                General Condition
              </FieldLabel>
              <select
                id="dr-cond"
                value={d.overallCondition}
                onChange={(e) => set('overallCondition', e.target.value as OverallCondition)}
                className={inputClass}
              >
                <option value="">Select condition</option>
                {(Object.keys(OVERALL_CONDITION_LABELS) as OverallCondition[]).map((c) => (
                  <option key={c} value={c}>
                    {OVERALL_CONDITION_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dr-mood" required>
                Mood &amp; Behavior
              </FieldLabel>
              <select
                id="dr-mood"
                value={d.moodBehavior}
                onChange={(e) => set('moodBehavior', e.target.value as MoodBehavior)}
                className={inputClass}
              >
                <option value="">Select mood</option>
                {(Object.keys(MOOD_BEHAVIOR_LABELS) as MoodBehavior[]).map((m) => (
                  <option key={m} value={m}>
                    {MOOD_BEHAVIOR_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dr-intake" required>
                Food &amp; Water Intake
              </FieldLabel>
              <select
                id="dr-intake"
                value={d.foodWaterIntake}
                onChange={(e) => set('foodWaterIntake', e.target.value as IntakeLevel)}
                className={inputClass}
              >
                <option value="">Select intake</option>
                {(Object.keys(INTAKE_LABELS) as IntakeLevel[]).map((i) => (
                  <option key={i} value={i}>
                    {INTAKE_LABELS[i]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="block text-sm font-semibold text-[#0B1F52] mb-1.5">
                Any Incident?
              </span>
              <div
                className="flex items-center gap-6 h-[42px]"
                role="radiogroup"
                aria-label="Any incident?"
              >
                {[
                  { v: true, label: 'Yes' },
                  { v: false, label: 'No' },
                ].map((o) => (
                  <label
                    key={o.label}
                    className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="dr-incident"
                      checked={d.incident === o.v}
                      onChange={() => set('incident', o.v)}
                      className="w-4 h-4 text-[#1E50C8] focus:ring-[#1E50C8]"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {d.incident && (
            <div>
              <FieldLabel htmlFor="dr-incident-details" required>
                What happened?
              </FieldLabel>
              <textarea
                id="dr-incident-details"
                rows={2}
                maxLength={400}
                value={d.incidentDetails}
                onChange={(e) => set('incidentDetails', e.target.value)}
                placeholder="e.g. Slipped in the bathroom at 4 PM, no injury, informed Carepoint."
                className={inputClass}
              />
            </div>
          )}

          <div>
            <span className="block text-sm font-semibold text-[#0B1F52] mb-2">
              Activities Performed<span className="text-red-600"> *</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {(Object.keys(CARE_ACTIVITY_LABELS) as CareActivity[]).map((a) => (
                <label
                  key={a}
                  className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={d.activities.includes(a)}
                    onChange={() => toggleActivity(a)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1E50C8] focus:ring-[#1E50C8]"
                  />
                  {CARE_ACTIVITY_LABELS[a]}
                </label>
              ))}
            </div>
            {d.activities.includes('other') && (
              <input
                type="text"
                maxLength={200}
                value={d.activitiesOther}
                onChange={(e) => set('activitiesOther', e.target.value)}
                placeholder="Other details"
                aria-label="Other activity details"
                className={`${inputClass} mt-3`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <FieldLabel htmlFor="dr-meds" required>
                Medicines today
              </FieldLabel>
              <input
                id="dr-meds"
                type="text"
                maxLength={400}
                value={d.medicationsSummary}
                onChange={(e) => set('medicationsSummary', e.target.value)}
                placeholder="e.g. All 3 doses given on time"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="dr-sleep" required>
                Sleep &amp; appetite
              </FieldLabel>
              <input
                id="dr-sleep"
                type="text"
                maxLength={300}
                value={d.sleepAppetite}
                onChange={(e) => set('sleepAppetite', e.target.value)}
                placeholder="e.g. 2-hour nap, ate 3 meals"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="dr-summary" required>
              Summary for the family
            </FieldLabel>
            <textarea
              id="dr-summary"
              rows={3}
              maxLength={1000}
              value={d.daySummary}
              onChange={(e) => set('daySummary', e.target.value)}
              placeholder="How the day went overall: health, mood, walking, anything the family should know."
              className={inputClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="dr-next">Additional notes / next shift</FieldLabel>
            <textarea
              id="dr-next"
              rows={2}
              maxLength={400}
              value={d.nextShiftNotes}
              onChange={(e) => set('nextShiftNotes', e.target.value)}
              placeholder="Add any additional notes, e.g. check fasting sugar at 7 AM."
              className={inputClass}
            />
          </div>

          <label className="flex items-start gap-2.5 text-sm text-red-800 cursor-pointer">
            <input
              type="checkbox"
              checked={d.doctorEscalation}
              onChange={(e) => set('doctorEscalation', e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 text-red-700 focus:ring-red-700"
            />
            The family should talk to a doctor about today
          </label>
        </fieldset>

        {message && (
          <p className="mt-4 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </p>
        )}
        {error && <p className="mt-4 text-sm text-red-700">{error}</p>}

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={handleSaveDraft}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B1F52] bg-white border border-[#C9DAFB] hover:bg-[#F5F8FE] disabled:opacity-50 rounded-xl"
          >
            <Save className="w-4 h-4" />
            Save Draft
          </button>
          <button
            type="submit"
            disabled={disabled || saving}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-xl"
          >
            {saving ? 'Sending…' : 'Submit Daily Report'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </Card>
  );
};
