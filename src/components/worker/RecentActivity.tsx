import React, { useMemo } from 'react';
import { Clock, FileText, LogIn, LogOut } from 'lucide-react';
import { Attendance, DailyReport, HourlyLog } from '../../types/care';
import { formatWhen, logTitle } from '../../lib/shift';
import { Card, CardHeader } from './ui';

interface Event {
  key: string;
  at: Date;
  icon: React.ReactNode;
  text: string;
}

/** Latest check-ins, hourly updates and daily reports, newest first. */
export const RecentActivity: React.FC<{
  patientName: string;
  attendance: Attendance[];
  logs: HourlyLog[];
  reports: DailyReport[];
  now: Date;
  onViewAll?: () => void;
}> = ({ patientName, attendance, logs, reports, now, onViewAll }) => {
  const events = useMemo(() => {
    const list: Event[] = [];
    attendance.forEach((a) => {
      const inAt = a.checkInAt?.toDate?.();
      if (inAt)
        list.push({
          key: `in-${a.id}`,
          at: inAt,
          icon: <LogIn className="w-4 h-4 text-emerald-600" />,
          text: 'Checked in for the shift',
        });
      const outAt = a.checkOutAt?.toDate?.();
      if (outAt)
        list.push({
          key: `out-${a.id}`,
          at: outAt,
          icon: <LogOut className="w-4 h-4 text-[#1E50C8]" />,
          text: 'Checked out',
        });
    });
    logs.forEach((l) => {
      const at = l.createdAt?.toDate?.();
      if (at)
        list.push({
          key: `log-${l.id}`,
          at,
          icon: <Clock className="w-4 h-4 text-[#1E50C8]" />,
          text: `Hourly update (${l.hourSlot}): ${logTitle(l)}`,
        });
    });
    reports.forEach((r) => {
      const at = r.createdAt?.toDate?.();
      if (at)
        list.push({
          key: `rep-${r.id}`,
          at,
          icon: <FileText className="w-4 h-4 text-[#0B1F52]" />,
          text: `Daily report sent for ${patientName}`,
        });
    });
    return list.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 6);
  }, [attendance, logs, reports, patientName]);

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={Clock}
        title="Recent Activities"
        right={
          onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-sm font-semibold text-[#1E50C8] hover:underline whitespace-nowrap"
            >
              View all →
            </button>
          )
        }
      />
      {events.length === 0 ? (
        <p className="text-sm text-slate-600 mt-4">
          Nothing yet. Check in, then your updates appear here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {events.map((e) => (
            <li key={e.key} className="py-2.5 flex items-center gap-3 text-sm">
              <span className="w-7 h-7 rounded-full bg-[#F2F6FD] flex items-center justify-center shrink-0">
                {e.icon}
              </span>
              <span className="flex-1 min-w-0 truncate text-slate-800">{e.text}</span>
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {formatWhen(e.at, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
