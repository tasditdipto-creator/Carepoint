import { ShiftType } from '../types/care';

/** Carepoint works on Bangladesh time. */
export const CAREPOINT_TIME_ZONE = 'Asia/Dhaka';

/** Today's date in Bangladesh as YYYY-MM-DD (correct even between midnight and 6 AM). */
export function dhakaDateIso(date: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAREPOINT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Current hour in Bangladesh, 0–23. */
export function dhakaHour(date: Date = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAREPOINT_TIME_ZONE,
    hour: '2-digit',
    hour12: false,
  }).format(date);
  return Number(hour) % 24;
}

/** 0 → "12:00 AM", 13 → "01:00 PM" (same format the existing logs use). */
export function hourSlotLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${String(twelve).padStart(2, '0')}:00 ${suffix}`;
}

/** Hour a shift usually starts (used to order the hour list). */
export const SHIFT_START_HOUR: Record<ShiftType, number> = {
  '8h_day': 8,
  '12h_day': 8,
  '12h_night': 20,
  '24h_live_in': 8,
};

/**
 * All 24 hour slots, starting from the shift's usual start time,
 * so night and 24-hour shifts can log every hour including midnight to 6 AM.
 */
export function hourSlotsForShift(shiftType: ShiftType | undefined): string[] {
  const start = shiftType ? SHIFT_START_HOUR[shiftType] : 0;
  return Array.from({ length: 24 }, (_, i) => hourSlotLabel(start + i));
}

/** Date and time shown in Bangladesh time, e.g. for report headers. */
export function formatDhakaDateTime(date: Date = new Date()): string {
  return `${new Intl.DateTimeFormat('en-GB', {
    timeZone: CAREPOINT_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)} (Bangladesh time)`;
}
