import React from 'react';
import { CalendarDays, CheckCircle2, LogIn, LogOut, XCircle } from 'lucide-react';
import { Attendance, CareCase } from '../../types/care';
import {
  addDaysIso,
  formatDayLabel,
  formatHours,
  hoursWorked,
  SHIFT_HOURS,
  shiftTimeRange,
  timeOf,
  weekdayShort,
} from '../../lib/shift';
import { Card, CardHeader, Pill } from './ui';

interface CheckInCardProps {
  careCase: CareCase;
  todayRecord: Attendance | null;
  openShift: Attendance | null;
  busy: boolean;
  error: string;
  now: Date;
  onCheckIn: () => void;
  onCheckOut: () => void;
}

/** Big check-in / check-out control for today's shift. */
export const CheckInCard: React.FC<CheckInCardProps> = ({
  careCase,
  todayRecord,
  openShift,
  busy,
  error,
  now,
  onCheckIn,
  onCheckOut,
}) => {
  const inactive = careCase.status !== 'active';
  const done = !openShift && todayRecord?.checkOutAt ? todayRecord : null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
              openShift ? 'bg-emerald-50' : done ? 'bg-[#EBF2FF]' : 'bg-amber-50'
            }`}
          >
            {openShift ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            ) : done ? (
              <CheckCircle2 className="w-6 h-6 text-[#1E50C8]" />
            ) : (
              <LogIn className="w-5 h-5 text-amber-700" />
            )}
          </span>
          <div>
            <p className="text-xs text-slate-600">
              Today&apos;s shift · {shiftTimeRange(careCase.shiftType)}
            </p>
            {openShift ? (
              <>
                <p className="text-base font-bold text-emerald-700">
                  Checked in at {timeOf(openShift.checkInAt)}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  On duty for {formatHours(hoursWorked(openShift, now))}. The family can see you
                  have arrived.
                </p>
              </>
            ) : done ? (
              <>
                <p className="text-base font-bold text-[#0B1F52]">Shift finished</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {timeOf(done.checkInAt)} – {timeOf(done.checkOutAt)} (
                  {formatHours(hoursWorked(done))})
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-amber-800">Not checked in yet</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Check in when you arrive at {careCase.patientName}&apos;s home. The family sees
                  the time.
                </p>
              </>
            )}
          </div>
        </div>

        {inactive ? (
          <Pill tone="slate">Care is {careCase.status}</Pill>
        ) : openShift ? (
          <button
            type="button"
            disabled={busy}
            onClick={onCheckOut}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B1F52] bg-white border-2 border-[#0B1F52] hover:bg-[#F5F8FE] disabled:opacity-50 rounded-xl whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {busy ? 'Saving…' : 'Check out'}
          </button>
        ) : done ? null : (
          <button
            type="button"
            disabled={busy}
            onClick={onCheckIn}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-xl whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            {busy ? 'Saving…' : 'Check in now'}
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-700 mt-3">{error}</p>}
    </Card>
  );
};

interface AttendanceOverviewProps {
  careCase: CareCase;
  attendance: Attendance[];
  todayRecord: Attendance | null;
  openShift: Attendance | null;
  today: string;
  now: Date;
}

/** Today's shift progress ring, this month's totals and the last 7 days. */
export const AttendanceOverview: React.FC<AttendanceOverviewProps> = ({
  careCase,
  attendance,
  todayRecord,
  openShift,
  today,
  now,
}) => {
  const shiftHours = SHIFT_HOURS[careCase.shiftType];
  const current = openShift ?? todayRecord;
  const todayHours = current ? hoursWorked(current, now) : 0;
  const pct = Math.min(1, todayHours / shiftHours);

  const month = today.slice(0, 7);
  const thisMonth = attendance.filter((a) => a.shiftDate.startsWith(month));
  const monthHours = thisMonth.reduce((sum, a) => sum + hoursWorked(a, now), 0);

  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(today, i - 6));
  const dayHours = days.map((d) => {
    const rec = attendance.find((a) => a.shiftDate === d);
    return rec ? hoursWorked(rec, now) : 0;
  });
  const maxBar = Math.max(shiftHours, ...dayHours);

  const radius = 52;
  const circ = 2 * Math.PI * radius;

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={CalendarDays}
        title="Attendance Overview"
        right={<span className="text-xs text-slate-500">Last 7 days</span>}
      />
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-[auto_auto_1fr] gap-6 items-center">
        <div className="relative w-[132px] h-[132px] mx-auto">
          <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="66" cy="66" r={radius} fill="none" stroke="#E6EEFB" strokeWidth="12" />
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="url(#att-ring)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${circ * pct} ${circ}`}
            />
            <defs>
              <linearGradient id="att-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0F9F6E" />
                <stop offset="100%" stopColor="#1E50C8" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold text-[#0B1F52] tabular-nums">
              {Math.round(pct * 100)}%
            </span>
            <span className="text-[11px] text-slate-600 leading-tight">
              of today&apos;s
              <br />
              {shiftHours} h shift
            </span>
          </div>
        </div>

        <div className="flex sm:flex-col gap-6 sm:gap-4 justify-center">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-lg font-bold text-[#0B1F52] tabular-nums leading-none">
                {thisMonth.length}
              </p>
              <p className="text-xs text-slate-600 mt-1">Days worked this month</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-5 h-5 text-[#1E50C8]" />
            <div>
              <p className="text-lg font-bold text-[#0B1F52] tabular-nums leading-none">
                {Math.round(monthHours)} h
              </p>
              <p className="text-xs text-slate-600 mt-1">Hours this month</p>
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-2 h-[132px] sm:pl-6 sm:border-l border-slate-100">
          {days.map((d, i) => {
            const h = dayHours[i];
            const isToday = d === today;
            return (
              <div key={d} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                <div className="w-full max-w-[22px] flex-1 flex items-end">
                  <div
                    title={`${formatDayLabel(d)}: ${h ? formatHours(h) : 'no shift'}`}
                    className={`w-full rounded-t-md ${
                      h ? (isToday ? 'bg-[#1E50C8]' : 'bg-[#5B8DEF]') : 'bg-slate-100'
                    }`}
                    style={{ height: `${h ? Math.max(8, (h / maxBar) * 100) : 6}%` }}
                  />
                </div>
                <span
                  className={`text-[11px] ${isToday ? 'font-bold text-[#0B1F52]' : 'text-slate-500'}`}
                >
                  {weekdayShort(d)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
};

/** List of shifts with check-in and check-out times. */
export const AttendanceHistory: React.FC<{ attendance: Attendance[]; now: Date }> = ({
  attendance,
  now,
}) => (
  <Card className="p-5 sm:p-6">
    <CardHeader
      icon={CalendarDays}
      title="Attendance History"
      subtitle="Times are Bangladesh time."
    />
    {attendance.length === 0 ? (
      <p className="text-sm text-slate-600 mt-4">No shifts yet. Your check-ins will appear here.</p>
    ) : (
      <div className="mt-4 divide-y divide-slate-100">
        {attendance.slice(0, 31).map((a) => (
          <div
            key={a.id}
            className="py-3 grid grid-cols-2 sm:grid-cols-[1.2fr_1fr_1fr_auto] gap-x-4 gap-y-1 items-center text-sm"
          >
            <span className="font-semibold text-[#0B1F52]">{formatDayLabel(a.shiftDate)}</span>
            <span className="text-slate-700">
              <span className="text-xs text-slate-500">In </span>
              {timeOf(a.checkInAt)}
            </span>
            <span className="text-slate-700">
              <span className="text-xs text-slate-500">Out </span>
              {timeOf(a.checkOutAt)}
            </span>
            <span className="justify-self-start sm:justify-self-end">
              {a.checkOutAt ? (
                <Pill tone="green">{formatHours(hoursWorked(a))}</Pill>
              ) : now.getTime() - (a.checkInAt?.toDate?.().getTime() ?? 0) < 26 * 3600000 ? (
                <Pill tone="blue" dot>
                  On duty
                </Pill>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-amber-800">
                  <XCircle className="w-3.5 h-3.5" />
                  No check-out
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    )}
  </Card>
);
