import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { HourlyLog, ShiftType } from '../../types/care';
import { findLogForSlot, logTitle, ShiftSlot, shiftSlots, slotStartMs } from '../../lib/shift';

interface HourlyTimelineProps {
  shiftType: ShiftType;
  shiftDate: string;
  logs: HourlyLog[];
  now: Date;
  /** Tap an hour that still needs an update. */
  onPickSlot?: (slot: ShiftSlot) => void;
  /** Wording for the family (read-only) instead of the worker. */
  familyView?: boolean;
  className?: string;
}

type SlotState = 'done' | 'now' | 'missed' | 'upcoming';

/** The shift's hours, top to bottom: sent (green), due now (blue), missed or upcoming (grey). */
export const HourlyTimeline: React.FC<HourlyTimelineProps> = ({
  shiftType,
  shiftDate,
  logs,
  now,
  onPickSlot,
  familyView = false,
  className = '',
}) => {
  const slots = shiftSlots(shiftType, shiftDate);
  const nowMs = now.getTime();

  return (
    <ol className={`relative ${className}`}>
      {slots.map((s, i) => {
        const log = findLogForSlot(logs, s);
        const start = slotStartMs(s);
        const state: SlotState = log
          ? 'done'
          : nowMs >= start && nowMs < start + 3600000
            ? 'now'
            : nowMs >= start + 3600000
              ? 'missed'
              : 'upcoming';
        const canPick = Boolean(onPickSlot) && (state === 'now' || state === 'missed');
        const last = i === slots.length - 1;

        const marker =
          state === 'done' ? (
            <span className="block w-4 h-4 rounded-full border-[3px] border-emerald-600 bg-white" />
          ) : state === 'now' ? (
            <span className="block w-4 h-4 rounded-full border-[3px] border-[#1E50C8] bg-white ring-4 ring-[#1E50C8]/15" />
          ) : (
            <span className="block w-4 h-4 rounded-full border-2 border-slate-300 bg-white" />
          );

        const label =
          state === 'done' && log ? (
            <span className="text-slate-900">{logTitle(log)}</span>
          ) : state === 'now' ? (
            <span className="font-semibold text-[#0B1F52]">
              {familyView ? 'Update expected this hour' : 'Update due now'}
            </span>
          ) : state === 'missed' ? (
            <span className="text-slate-400">{familyView ? 'No update' : 'No update sent'}</span>
          ) : (
            <span className="text-slate-400">Upcoming</span>
          );

        const row = (
          <>
            <span className="relative flex flex-col items-center self-stretch w-4 shrink-0">
              <span className="block mt-[3px]">{marker}</span>
              {!last && (
                <span
                  className={`block flex-1 w-0.5 -mb-3 ${state === 'done' ? 'bg-emerald-600' : 'bg-slate-200'}`}
                />
              )}
            </span>
            <span
              className={`w-[72px] shrink-0 font-mono text-sm tabular-nums ${
                state === 'upcoming' || state === 'missed' ? 'text-slate-400' : 'text-slate-900'
              }`}
            >
              {s.slot}
            </span>
            <span className="w-5 shrink-0 flex justify-center pt-0.5">
              {state === 'done' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : state === 'now' ? (
                <span className="block w-3 h-3 rounded-full bg-[#1E50C8]" />
              ) : (
                <span className="block w-3 h-3 rounded-full bg-slate-200" />
              )}
            </span>
            <span className="flex-1 min-w-0 text-sm truncate text-left">{label}</span>
            {canPick && <span className="text-xs font-semibold text-[#1E50C8] shrink-0">Add</span>}
          </>
        );

        return (
          <li key={`${s.date}-${s.slot}`}>
            {canPick ? (
              <button
                type="button"
                onClick={() => onPickSlot?.(s)}
                className={`w-full flex items-start gap-3 px-2 pt-2 pb-3 rounded-lg text-left hover:bg-[#F5F8FE] ${
                  state === 'now' ? 'bg-[#EBF2FF]' : ''
                }`}
              >
                {row}
              </button>
            ) : (
              <div className="flex items-start gap-3 px-2 pt-2 pb-3 rounded-lg">{row}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
};
