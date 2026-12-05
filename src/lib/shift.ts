import { Attendance, HourlyLog, ShiftType } from '../types/care';
import { CAREPOINT_TIME_ZONE, dhakaDateIso, hourSlotLabel, SHIFT_START_HOUR } from './time';

/** How long each shift type lasts, in hours. */
export const SHIFT_HOURS: Record<ShiftType, number> = {
  '8h_day': 8,
  '12h_day': 12,
  '12h_night': 12,
  '24h_live_in': 24,
};

const clockLabel = (hour: number) => {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12}:00 ${suffix}`;
};

/** e.g. "8:00 AM – 8:00 PM". */
export function shiftTimeRange(shiftType: ShiftType): string {
  const start = SHIFT_START_HOUR[shiftType];
  return `${clockLabel(start)} – ${clockLabel(start + SHIFT_HOURS[shiftType])}`;
}

/** Add days to a YYYY-MM-DD date. */
export function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export interface ShiftSlot {
  /** Calendar date of this hour (night shifts run past midnight). */
  date: string;
  /** Same label the hourly logs use, e.g. "08:00 AM". */
  slot: string;
  hour: number;
}

/** The hour slots of one shift that started on shiftDate. */
export function shiftSlots(shiftType: ShiftType, shiftDate: string): ShiftSlot[] {
  const start = SHIFT_START_HOUR[shiftType];
  return Array.from({ length: SHIFT_HOURS[shiftType] }, (_, i) => {
    const hour = start + i;
    return {
      date: addDaysIso(shiftDate, Math.floor(hour / 24)),
      slot: hourSlotLabel(hour),
      hour: hour % 24,
    };
  });
}

/** Start of a slot as a real moment in time (Bangladesh is UTC+6 all year). */
export function slotStartMs(s: ShiftSlot): number {
  const [y, m, d] = s.date.split('-').map(Number);
  return Date.UTC(y, m - 1, d, s.hour) - 6 * 3600 * 1000;
}

export function findLogForSlot(logs: HourlyLog[], s: ShiftSlot): HourlyLog | undefined {
  return logs.find((l) => l.logDate === s.date && l.hourSlot === s.slot);
}

/** True when the hourly log has vital signs (0 = not measured). */
export function hasVitals(log: HourlyLog): boolean {
  return log.pulseBpm > 0 || log.tempF > 0 || log.spo2 > 0 || Boolean(log.bloodPressure);
}

/** Short title for an hourly log, e.g. "Breakfast assistance". */
export function logTitle(log: HourlyLog): string {
  if (log.activity) return log.activity;
  const note = log.notes.trim();
  return note.length > 48 ? `${note.slice(0, 45)}…` : note;
}

export function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "8:02 AM" in Bangladesh time. */
export function formatDhakaTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: CAREPOINT_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** "Today, 7:45 PM", "Yesterday, 6:30 PM" or "3 Dec, 8:10 AM" (Bangladesh time). */
export function formatWhen(date: Date, now: Date = new Date()): string {
  const day = dhakaDateIso(date);
  const today = dhakaDateIso(now);
  const time = formatDhakaTime(date);
  if (day === today) return `Today, ${time}`;
  if (day === addDaysIso(today, -1)) return `Yesterday, ${time}`;
  const label = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAREPOINT_TIME_ZONE,
    day: 'numeric',
    month: 'short',
  }).format(date);
  return `${label}, ${time}`;
}

/** "Sat, 6 Dec" for a YYYY-MM-DD date. */
export function formatDayLabel(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "Mon" for a YYYY-MM-DD date. */
export function weekdayShort(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

/** Hours worked in one attendance record (up to now if still on duty). */
export function hoursWorked(a: Attendance, now: Date = new Date()): number {
  const start = a.checkInAt?.toDate?.();
  if (!start) return 0;
  const end = a.checkOutAt?.toDate?.() ?? now;
  return Math.max(0, (end.getTime() - start.getTime()) / 3600000);
}

/** "12 h 5 min" / "45 min". */
export function formatHours(hours: number): string {
  const totalMin = Math.round(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Today's shift for a worker on a case.
 * - todayRecord: the attendance for today's date, if any.
 * - openShift: the shift they're on now (checked in, not out). Night and 24-hour shifts
 *   that started yesterday still count until they check out.
 */
export function currentShift(
  attendance: Attendance[],
  shiftType: ShiftType,
  today: string
): { todayRecord: Attendance | null; openShift: Attendance | null } {
  const todayRecord = attendance.find((a) => a.shiftDate === today) ?? null;
  if (todayRecord && !todayRecord.checkOutAt) return { todayRecord, openShift: todayRecord };
  const overnight = shiftType === '12h_night' || shiftType === '24h_live_in';
  const yesterday = attendance.find((a) => a.shiftDate === addDaysIso(today, -1));
  if (overnight && yesterday && !yesterday.checkOutAt) {
    return { todayRecord, openShift: yesterday };
  }
  return { todayRecord, openShift: null };
}

/** "8:02 AM" for a Firestore time, or "—" if it isn't there yet. */
export function timeOf(ts: { toDate?: () => Date } | null | undefined): string {
  const d = ts?.toDate?.();
  return d ? formatDhakaTime(d) : '—';
}
