import React from 'react';
import { findCareType } from '../data/services';
import {
  CAREGIVER_PREFERENCE_LABELS,
  CareRequest,
  PLAN_DURATION_LABELS,
} from '../types/care';

/** "৳1,500/shift", or "Price set by Carepoint" for booking-form requests (budget 0). */
export function formatRequestPrice(req: Pick<CareRequest, 'budgetBdt'>): string {
  return req.budgetBdt > 0 ? `৳${req.budgetBdt.toLocaleString()}/shift` : 'Price set by Carepoint';
}

/** Small chips with the booking-form details of a care request (shows nothing for older requests). */
export const RequestPlanDetails: React.FC<{ req: CareRequest; className?: string }> = ({
  req,
  className = '',
}) => {
  const found = req.careType ? findCareType(req.careType) : undefined;
  const chips = [
    found?.careType.name,
    req.planDuration ? `${PLAN_DURATION_LABELS[req.planDuration]} plan` : '',
    req.startDate ? `Starts ${req.startDate}` : '',
    req.caregiverPreference && req.caregiverPreference !== 'any'
      ? CAREGIVER_PREFERENCE_LABELS[req.caregiverPreference]
      : '',
  ].filter(Boolean) as string[];

  if (chips.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {chips.map((chip) => (
        <span
          key={chip}
          className="px-2 py-0.5 text-[11px] font-medium text-[#0B1F52] bg-[#EBF2FF] border border-[#C9DAFB] rounded-md"
        >
          {chip}
        </span>
      ))}
    </div>
  );
};
