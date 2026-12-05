import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, LogIn, Send } from 'lucide-react';
import {
  CareCase,
  CONDITION_FLAG_LABELS,
  ConditionFlag,
  HOURLY_ACTIVITY_SUGGESTIONS,
  HourlyLog,
  WorkerType,
} from '../../types/care';
import { createHourlyLog } from '../../services/careService';
import { friendlyErrorMessage } from '../../firebase';
import { findLogForSlot, ShiftSlot, shiftSlots, slotStartMs } from '../../lib/shift';
import { Card, CardHeader, FieldLabel, inputClass } from './ui';

interface HourlyUpdateFormProps {
  careCase: CareCase;
  workerUid: string;
  workerName: string;
  workerType: WorkerType;
  logs: HourlyLog[];
  /** Date the current shift started. */
  shiftDate: string;
  onDuty: boolean;
  now: Date;
  /** Hour picked from the timeline. */
  presetSlot: ShiftSlot | null;
  checkInBusy: boolean;
  onCheckIn: () => void;
}

const slotKey = (s: ShiftSlot) => `${s.date}|${s.slot}`;

/** Hourly update: what was done this hour, a note for the family and (optionally) vital signs. */
export const HourlyUpdateForm: React.FC<HourlyUpdateFormProps> = ({
  careCase,
  workerUid,
  workerName,
  workerType,
  logs,
  shiftDate,
  onDuty,
  now,
  presetSlot,
  checkInBusy,
  onCheckIn,
}) => {
  // Hours of this shift that have started (you can catch up on an earlier hour).
  const slotOptions = useMemo(
    () => shiftSlots(careCase.shiftType, shiftDate).filter((s) => slotStartMs(s) <= now.getTime()),
    [careCase.shiftType, shiftDate, now]
  );
  const currentKey = slotOptions.length ? slotKey(slotOptions[slotOptions.length - 1]) : '';

  const [selected, setSelected] = useState(currentKey);
  const [activity, setActivity] = useState('');
  const [notes, setNotes] = useState('');
  const [medicationGiven, setMedicationGiven] = useState('');
  const [mealHydration, setMealHydration] = useState('');
  const [moodMobility, setMoodMobility] = useState('');
  const [conditionFlag, setConditionFlag] = useState<ConditionFlag>('normal');
  const [vitalsOn, setVitalsOn] = useState(workerType === 'nurse');
  const [bloodPressure, setBloodPressure] = useState('');
  const [pulse, setPulse] = useState('');
  const [temp, setTemp] = useState('');
  const [spo2, setSpo2] = useState('');
  const [sugar, setSugar] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Follow the clock, or the hour tapped on the timeline.
  useEffect(() => {
    if (presetSlot) setSelected(slotKey(presetSlot));
  }, [presetSlot]);
  useEffect(() => {
    setSelected((prev) => (slotOptions.some((s) => slotKey(s) === prev) ? prev : currentKey));
  }, [slotOptions, currentKey]);

  const slot = slotOptions.find((s) => slotKey(s) === selected) ?? null;
  const alreadySent = slot ? findLogForSlot(logs, slot) : undefined;

  const pulseNum = Number(pulse) || 0;
  const tempNum = Number(temp) || 0;
  const spo2Num = Number(spo2) || 0;

  // Same safety thresholds as before (to be confirmed by Carepoint's medical lead).
  const advisory = useMemo(() => {
    if (!vitalsOn) return null;
    const warnings: string[] = [];
    let level = 0; // 0 normal, 1 attention, 2 urgent
    if (spo2Num) {
      if (spo2Num < 90) {
        warnings.push(`Very low oxygen (${spo2Num}%)`);
        level = 2;
      } else if (spo2Num < 94) {
        warnings.push(`Low oxygen (${spo2Num}%)`);
        level = Math.max(level, 1);
      }
    }
    if (tempNum) {
      if (tempNum >= 102) {
        warnings.push(`High fever (${tempNum} °F)`);
        level = 2;
      } else if (tempNum >= 100.4 || tempNum <= 96) {
        warnings.push(`Temperature out of range (${tempNum} °F)`);
        level = Math.max(level, 1);
      }
    }
    if (pulseNum) {
      if (pulseNum < 50 || pulseNum > 120) {
        warnings.push(`Pulse far from normal (${pulseNum} bpm)`);
        level = 2;
      } else if (pulseNum < 55 || pulseNum > 105) {
        warnings.push(`Pulse a little high or low (${pulseNum} bpm)`);
        level = Math.max(level, 1);
      }
    }
    const flag: ConditionFlag = level === 2 ? 'urgent' : level === 1 ? 'attention' : 'normal';
    return warnings.length ? { warnings, flag } : null;
  }, [vitalsOn, spo2Num, tempNum, pulseNum]);

  const disabled = !onDuty || careCase.status !== 'active';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!slot) {
      setError('Choose the hour this update is for.');
      return;
    }
    if (notes.trim().length < 2) {
      setError('Write a short note for the family.');
      return;
    }
    if (vitalsOn && !pulseNum && !tempNum && !spo2Num && !bloodPressure.trim()) {
      setError('Enter the vital signs you checked, or untick "I checked vital signs".');
      return;
    }
    setSaving(true);
    try {
      await createHourlyLog({
        careCase,
        workerUid,
        workerName,
        logDate: slot.date,
        hourSlot: slot.slot,
        activity: activity.trim(),
        notes: notes.trim(),
        bloodPressure: vitalsOn ? bloodPressure : '',
        pulseBpm: vitalsOn ? pulseNum : 0,
        tempF: vitalsOn ? tempNum : 0,
        spo2: vitalsOn ? spo2Num : 0,
        bloodSugarMmol: vitalsOn ? sugar : '',
        medicationGiven,
        mealHydration,
        moodMobility,
        conditionFlag,
      });
      setSuccess(`Sent. The family can now see your ${slot.slot} update.`);
      setActivity('');
      setNotes('');
      setMedicationGiven('');
      setMealHydration('');
      setMoodMobility('');
      setBloodPressure('');
      setPulse('');
      setTemp('');
      setSpo2('');
      setSugar('');
      setConditionFlag('normal');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={Clock}
        title="Send Hourly Update"
        subtitle="The family sees it straight away in their Family Monitor."
      />

      {!onDuty && careCase.status === 'active' && (
        <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Check in first. Hourly updates open when your shift starts.
          </p>
          <button
            type="button"
            disabled={checkInBusy}
            onClick={onCheckIn}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            Check in now
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <fieldset disabled={disabled} className="space-y-5 disabled:opacity-60">
          <div>
            <FieldLabel htmlFor="hu-slot" required>
              Which hour?
            </FieldLabel>
            <select
              id="hu-slot"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className={`${inputClass} font-mono`}
            >
              {slotOptions.length === 0 && <option value="">Your shift hasn&apos;t started</option>}
              {[...slotOptions].reverse().map((s) => (
                <option key={slotKey(s)} value={slotKey(s)}>
                  {s.slot}
                  {findLogForSlot(logs, s) ? '  (sent)' : ''}
                </option>
              ))}
            </select>
            {alreadySent && (
              <p className="text-xs text-slate-600 mt-1.5">
                You already sent an update for this hour. Sending again adds another one.
              </p>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="hu-activity">What did you do this hour?</FieldLabel>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {HOURLY_ACTIVITY_SUGGESTIONS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setActivity(a)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                    activity === a
                      ? 'bg-[#0B1F52] text-white border-[#0B1F52]'
                      : 'bg-white text-slate-700 border-[#C9DAFB] hover:border-[#1E50C8]'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
            <input
              id="hu-activity"
              type="text"
              maxLength={60}
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              placeholder="Or type it, e.g. Helped with prayer and rest"
              className={inputClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="hu-notes" required>
              Note for the family
            </FieldLabel>
            <textarea
              id="hu-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Ate half a plate of khichuri, drank 2 glasses of water, now resting comfortably."
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="hu-med">Medicine given</FieldLabel>
              <input
                id="hu-med"
                type="text"
                maxLength={200}
                value={medicationGiven}
                onChange={(e) => setMedicationGiven(e.target.value)}
                placeholder="e.g. Losartan 50 mg at 9:00"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hu-meal">Food and water</FieldLabel>
              <input
                id="hu-meal"
                type="text"
                maxLength={200}
                value={mealHydration}
                onChange={(e) => setMealHydration(e.target.value)}
                placeholder="e.g. Breakfast + 250 ml water"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hu-mood">Mood and movement</FieldLabel>
              <input
                id="hu-mood"
                type="text"
                maxLength={140}
                value={moodMobility}
                onChange={(e) => setMoodMobility(e.target.value)}
                placeholder="e.g. Calm, walked with support"
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="hu-flag">How is the patient?</FieldLabel>
              <select
                id="hu-flag"
                value={conditionFlag}
                onChange={(e) => setConditionFlag(e.target.value as ConditionFlag)}
                className={inputClass}
              >
                {(Object.keys(CONDITION_FLAG_LABELS) as ConditionFlag[]).map((f) => (
                  <option key={f} value={f}>
                    {CONDITION_FLAG_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border border-[#DCE6F7] rounded-xl p-4 space-y-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-[#0B1F52] cursor-pointer">
              <input
                type="checkbox"
                checked={vitalsOn}
                onChange={(e) => setVitalsOn(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1E50C8] focus:ring-[#1E50C8]"
              />
              I checked vital signs this hour
            </label>
            {vitalsOn && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label htmlFor="hu-bp" className="block text-xs font-medium text-slate-700 mb-1">
                    BP (mmHg)
                  </label>
                  <input
                    id="hu-bp"
                    type="text"
                    maxLength={24}
                    value={bloodPressure}
                    onChange={(e) => setBloodPressure(e.target.value)}
                    placeholder="120/80"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="hu-pulse"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Pulse (bpm)
                  </label>
                  <input
                    id="hu-pulse"
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={250}
                    value={pulse}
                    onChange={(e) => setPulse(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="hu-temp"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Temp (°F)
                  </label>
                  <input
                    id="hu-temp"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min={90}
                    max={112}
                    value={temp}
                    onChange={(e) => setTemp(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="hu-spo2"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    SpO2 (%)
                  </label>
                  <input
                    id="hu-spo2"
                    type="number"
                    inputMode="numeric"
                    min={50}
                    max={100}
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="hu-sugar"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Sugar (mmol/L)
                  </label>
                  <input
                    id="hu-sugar"
                    type="text"
                    maxLength={20}
                    value={sugar}
                    onChange={(e) => setSugar(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            )}
            {advisory && (
              <div
                className={`p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  advisory.flag === 'urgent'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <span className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {advisory.warnings.join(' · ')}. Suggested: mark as{' '}
                    <strong>{CONDITION_FLAG_LABELS[advisory.flag]}</strong>
                    {advisory.flag === 'urgent' && ' and call Carepoint now'}.
                  </span>
                </span>
                {conditionFlag !== advisory.flag && (
                  <button
                    type="button"
                    onClick={() => setConditionFlag(advisory.flag)}
                    className="px-3 py-1.5 font-semibold bg-white border border-current rounded-lg whitespace-nowrap"
                  >
                    Use this
                  </button>
                )}
              </div>
            )}
          </div>
        </fieldset>

        {success && (
          <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {success}
          </p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={disabled || saving || !slot}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-xl"
        >
          <Send className="w-4 h-4" />
          {saving ? 'Sending…' : 'Send Hourly Update'}
        </button>
      </form>
    </Card>
  );
};
