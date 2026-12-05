import React from 'react';
import { ArrowRight, Clock, LogIn, MapPin, Phone, Stethoscope, Users } from 'lucide-react';
import {
  Attendance,
  CareCase,
  CareCasePrivateDetails,
  PATIENT_CATEGORY_LABELS,
  SHIFT_TYPE_LABELS,
} from '../../types/care';
import { SHIFT_HOURS, shiftTimeRange } from '../../lib/shift';
import { Card, InitialsAvatar, Pill } from './ui';

const statusPill = (careCase: CareCase, openShift: Attendance | null) =>
  careCase.status !== 'active' ? (
    <Pill tone="slate">{careCase.status === 'paused' ? 'Paused' : 'Completed'}</Pill>
  ) : openShift ? (
    <Pill tone="green" dot>
      In progress
    </Pill>
  ) : (
    <Pill tone="amber" dot>
      Not started
    </Pill>
  );

/** Overview card: who you're caring for today, with Check in / View details. */
export const ActiveAssignmentCard: React.FC<{
  careCase: CareCase;
  openShift: Attendance | null;
  checkedOutToday: boolean;
  checkInBusy: boolean;
  onCheckIn: () => void;
  onViewDetails: () => void;
}> = ({ careCase, openShift, checkedOutToday, checkInBusy, onCheckIn, onViewDetails }) => (
  <Card className="p-5 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-bold text-[#0B1F52]">Active Assignment</h2>
      {statusPill(careCase, openShift)}
    </div>
    <div className="mt-4 flex flex-col sm:flex-row gap-5">
      <div className="w-full sm:w-[120px] h-[120px] rounded-xl bg-gradient-to-br from-[#EBF2FF] to-[#DCE8FD] flex items-center justify-center shrink-0">
        <InitialsAvatar name={careCase.patientName} className="w-16 h-16 text-xl bg-white" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold text-[#0B1F52]">{careCase.patientName}</h3>
          <span className="text-xs font-semibold text-[#1E50C8] bg-[#EBF2FF] px-2.5 py-1 rounded-lg">
            {PATIENT_CATEGORY_LABELS[careCase.patientCategory]}
          </span>
        </div>
        <p className="flex items-center gap-2 text-sm text-slate-700">
          <MapPin className="w-4 h-4 text-slate-500" />
          {careCase.cityArea}
        </p>
        <p className="flex items-center gap-2 text-sm text-slate-700">
          <Clock className="w-4 h-4 text-slate-500" />
          {shiftTimeRange(careCase.shiftType)}{' '}
          <span className="text-slate-500">({SHIFT_HOURS[careCase.shiftType]} hours)</span>
        </p>
      </div>
    </div>
    <div className="mt-4 flex flex-col md:flex-row md:items-end gap-3">
      <p className="flex-1 text-sm text-slate-700 bg-[#F5F8FE] border border-[#E3EBF8] rounded-xl px-4 py-3">
        <span className="font-semibold text-[#0B1F52]">Care plan: </span>
        {careCase.careSummary || 'Ask Carepoint for the care plan.'}
      </p>
      <div className="flex gap-2 shrink-0">
        {careCase.status === 'active' && !openShift && !checkedOutToday && (
          <button
            type="button"
            disabled={checkInBusy}
            onClick={onCheckIn}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            Check in
          </button>
        )}
        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl whitespace-nowrap"
        >
          View Details
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  </Card>
);

/** "My Assignment" page: everything the worker needs to know about the patient. */
export const AssignmentDetails: React.FC<{
  careCase: CareCase;
  casePrivate: CareCasePrivateDetails | null;
  openShift: Attendance | null;
}> = ({ careCase, casePrivate, openShift }) => (
  <div className="space-y-6">
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <InitialsAvatar name={careCase.patientName} className="w-16 h-16 text-xl" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-[#0B1F52]">{careCase.patientName}</h2>
            {statusPill(careCase, openShift)}
          </div>
          <p className="text-sm text-slate-600 mt-1">
            {PATIENT_CATEGORY_LABELS[careCase.patientCategory]} · {careCase.patientAgeLabel} ·{' '}
            {careCase.cityArea}
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-[#F5F8FE] border border-[#E3EBF8] rounded-xl">
          <p className="text-xs font-semibold text-slate-500">Care plan</p>
          <p className="text-sm text-slate-800 mt-1 leading-relaxed">
            {careCase.careSummary || 'Ask Carepoint for the care plan.'}
          </p>
        </div>
        <div className="p-4 bg-[#F5F8FE] border border-[#E3EBF8] rounded-xl">
          <p className="text-xs font-semibold text-slate-500">Shift</p>
          <p className="text-sm text-slate-800 mt-1">
            {SHIFT_TYPE_LABELS[careCase.shiftType]}: {shiftTimeRange(careCase.shiftType)}
          </p>
        </div>
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <h3 className="font-display text-lg font-bold text-[#0B1F52]">Home and contacts</h3>
      <p className="text-xs text-slate-600 mt-0.5">
        Private. Only you, the family who booked and Carepoint staff can see this.
      </p>
      {casePrivate ? (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <p className="flex items-start gap-2.5 text-slate-800">
            <MapPin className="w-4 h-4 text-[#1E50C8] shrink-0 mt-0.5" />
            {casePrivate.streetAddress}
          </p>
          <a
            href={`tel:${casePrivate.emergencyPhone.replace(/[^\d+]/g, '')}`}
            className="flex items-start gap-2.5 text-[#1E50C8] font-semibold hover:underline"
          >
            <Phone className="w-4 h-4 shrink-0 mt-0.5" />
            {casePrivate.emergencyPhone}
          </a>
          <p className="flex items-start gap-2.5 text-slate-800">
            <Stethoscope className="w-4 h-4 text-[#1E50C8] shrink-0 mt-0.5" />
            {casePrivate.doctorContact || 'No doctor added'}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-600 mt-4">Loading private details…</p>
      )}
    </Card>

    <Card className="p-5 sm:p-6 flex items-start gap-3">
      <Users className="w-5 h-5 text-[#1E50C8] shrink-0 mt-0.5" />
      <div className="text-sm text-slate-700">
        <p className="font-semibold text-[#0B1F52]">Who sees your updates</p>
        <p className="mt-1">
          {careCase.clientName} and {careCase.familyEmails.length} invited family member
          {careCase.familyEmails.length === 1 ? '' : 's'} see your check-in time, hourly updates and
          daily report in their Family Monitor.
        </p>
      </div>
    </Card>
  </div>
);
