import React from 'react';
import { CheckCircle2, Clock, LogIn, LogOut } from 'lucide-react';
import { Attendance, CareCase, HourlyLog } from '../../types/care';
import { dhakaDateIso } from '../../lib/time';
import {
  addDaysIso,
  currentShift,
  findLogForSlot,
  formatHours,
  hoursWorked,
  shiftSlots,
  shiftTimeRange,
  timeOf,
  weekdayShort,
} from '../../lib/shift';
import { HourlyTimeline } from '../worker/HourlyTimeline';
import { Card, Pill } from '../worker/ui';

/**
 * Family Monitor: has the nurse/caregiver arrived today, and which hours have updates.
 * Same data the worker sees, read-only.
 */
export const TodayCareCard: React.FC<{
  careCase: CareCase;
  attendance: Attendance[];
  logs: HourlyLog[];
  now: Date;
}> = ({ careCase, attendance, logs, now }) => {
  const today = dhakaDateIso(now);
  const { todayRecord, openShift } = currentShift(attendance, careCase.shiftType, today);
  const shiftDate = openShift?.shiftDate ?? today;
  const finished = !openShift && todayRecord?.checkOutAt ? todayRecord : null;
  const slots = shiftSlots(careCase.shiftType, shiftDate);
  const sent = slots.filter((s) => findLogForSlot(logs, s)).length;
  const worker = careCase.assignedWorkerName.split(' ')[0] || 'The caregiver';
  const week = Array.from({ length: 7 }, (_, i) => addDaysIso(today, i - 6));

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F52]">
            Today with {careCase.assignedWorkerName}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Shift {shiftTimeRange(careCase.shiftType)} · {sent} of {slots.length} hourly updates
            sent
          </p>
        </div>
        {openShift ? (
          <Pill tone="green" dot>
            On duty now
          </Pill>
        ) : finished ? (
          <Pill tone="blue">Shift finished</Pill>
        ) : (
          <Pill tone="amber" dot>
            Not arrived yet
          </Pill>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 bg-[#F5F8FE] border border-[#E3EBF8] rounded-xl space-y-3">
            <p className="flex items-center gap-2.5 text-sm">
              <LogIn className="w-4 h-4 text-emerald-600" />
              <span className="text-slate-600">Arrived</span>
              <span className="ml-auto font-semibold text-[#0B1F52]">
                {openShift || todayRecord ? timeOf((openShift ?? todayRecord)!.checkInAt) : '—'}
              </span>
            </p>
            <p className="flex items-center gap-2.5 text-sm">
              <LogOut className="w-4 h-4 text-[#1E50C8]" />
              <span className="text-slate-600">Left</span>
              <span className="ml-auto font-semibold text-[#0B1F52]">
                {finished ? timeOf(finished.checkOutAt) : openShift ? 'Still there' : '—'}
              </span>
            </p>
            <p className="flex items-center gap-2.5 text-sm">
              <Clock className="w-4 h-4 text-slate-500" />
              <span className="text-slate-600">Time on duty</span>
              <span className="ml-auto font-semibold text-[#0B1F52]">
                {openShift
                  ? formatHours(hoursWorked(openShift, now))
                  : finished
                    ? formatHours(hoursWorked(finished))
                    : '—'}
              </span>
            </p>
            {!openShift && !finished && (
              <p className="text-xs text-slate-600 pt-1">
                {worker} checks in on arrival. You&apos;ll see the time here.
              </p>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Last 7 days</p>
            <div className="grid grid-cols-7 gap-1.5">
              {week.map((d) => {
                const rec = attendance.find((a) => a.shiftDate === d);
                return (
                  <div
                    key={d}
                    title={
                      rec
                        ? `${d}: in ${timeOf(rec.checkInAt)}, out ${timeOf(rec.checkOutAt)}`
                        : `${d}: no shift`
                    }
                    className={`rounded-lg border px-1 py-2 text-center ${
                      rec ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <p className="text-[11px] text-slate-600">{weekdayShort(d)}</p>
                    {rec ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto mt-1" />
                    ) : (
                      <p className="text-xs text-slate-400 mt-1">—</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <HourlyTimeline
            shiftType={careCase.shiftType}
            shiftDate={shiftDate}
            logs={logs}
            now={now}
            familyView
            className="max-h-[340px] overflow-y-auto pr-1"
          />
        </div>
      </div>
    </Card>
  );
};
