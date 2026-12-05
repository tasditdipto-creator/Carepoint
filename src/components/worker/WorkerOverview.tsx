import React from 'react';
import {
  BriefcaseMedical,
  CalendarDays,
  CheckCircle2,
  Clock,
  Heart,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { Attendance, CareCase, DailyReport, HourlyLog, WorkerProfile } from '../../types/care';
import {
  findLogForSlot,
  greetingFor,
  ShiftSlot,
  shiftSlots,
  shiftTimeRange,
  timeOf,
} from '../../lib/shift';
import { dhakaHour } from '../../lib/time';
import { AttendanceOverview, CheckInCard } from './AttendanceWidgets';
import { ActiveAssignmentCard } from './AssignmentCards';
import { DailyReportForm } from './DailyReportForm';
import { HourlyTimeline } from './HourlyTimeline';
import { RecentActivity } from './RecentActivity';
import { Card, CardHeader, Pill } from './ui';
import type { WorkerSection } from './sections';

export interface WorkerOverviewProps {
  firstName: string;
  workerUid: string;
  workerName: string;
  profile: WorkerProfile | null;
  profileLoading: boolean;
  careCase: CareCase | null;
  logs: HourlyLog[];
  reports: DailyReport[];
  attendance: Attendance[];
  todayRecord: Attendance | null;
  openShift: Attendance | null;
  /** Date the current (or today's) shift started. */
  shiftDate: string;
  today: string;
  now: Date;
  checkInBusy: boolean;
  attendanceError: string;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onGo: (section: WorkerSection) => void;
  onPickSlot: (slot: ShiftSlot) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_dhaka_caregiver_1796162047139.jpg';

const StatCard: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: React.ReactNode;
  sub?: string;
}> = ({ icon, iconBg, label, value, sub }) => (
  <Card className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3.5">
    <span
      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}
    >
      {icon}
    </span>
    <div className="min-w-0">
      <p className="text-xs sm:text-sm text-slate-600">{label}</p>
      <div className="text-sm sm:text-base font-bold text-[#0B1F52] leading-snug break-words">
        {value}
      </div>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  </Card>
);

/** First page of the Worker Portal, laid out like the owner's reference design. */
export const WorkerOverview: React.FC<WorkerOverviewProps> = (props) => {
  const {
    firstName,
    profile,
    profileLoading,
    careCase,
    logs,
    reports,
    attendance,
    todayRecord,
    openShift,
    shiftDate,
    today,
    now,
    checkInBusy,
    attendanceError,
    onCheckIn,
    onCheckOut,
    onGo,
    onPickSlot,
  } = props;

  const greeting = greetingFor(dhakaHour(now));
  const checkedOutToday = Boolean(!openShift && todayRecord?.checkOutAt);

  const slots = careCase ? shiftSlots(careCase.shiftType, shiftDate) : [];
  const sentCount = slots.filter((s) => findLogForSlot(logs, s)).length;

  const attendanceValue = !careCase ? (
    <span className="text-slate-400">—</span>
  ) : openShift ? (
    <span className="text-emerald-700">Checked in {timeOf(openShift.checkInAt)}</span>
  ) : checkedOutToday ? (
    <span>Shift done</span>
  ) : (
    <span className="text-amber-700">Not checked in</span>
  );

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#E4EDFD] via-[#EEF3FE] to-[#F7FAFF] border border-[#DCE6F7]">
        <div className="relative z-10 px-6 sm:px-8 pt-7 pb-20 sm:pb-24 lg:max-w-[58%]">
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0B1F52] tracking-tight">
            {greeting}, {firstName}! <span aria-hidden="true">👋</span>
          </h1>
          <p className="text-sm sm:text-lg text-slate-700 mt-2">
            {careCase
              ? `Let's keep ${careCase.patientName} safe and well today.`
              : 'Your work, attendance and reports in one place.'}
          </p>
        </div>
        <img
          src={HERO_IMAGE}
          alt=""
          className="hidden lg:block absolute right-0 top-0 h-full w-[46%] object-cover object-center"
          style={{ maskImage: 'linear-gradient(to right, transparent, black 30%)' }}
        />
      </div>

      {/* Today at a glance */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 -mt-16 sm:-mt-20 relative z-10 px-2 sm:px-4">
        <StatCard
          icon={<CalendarDays className="w-5 h-5 text-[#1E50C8]" />}
          iconBg="bg-[#EBF2FF]"
          label="Today's Shift"
          value={careCase ? shiftTimeRange(careCase.shiftType) : '—'}
        />
        <StatCard
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          iconBg="bg-emerald-50"
          label="Attendance Status"
          value={attendanceValue}
        />
        <StatCard
          icon={<Heart className="w-5 h-5 text-[#1E50C8]" />}
          iconBg="bg-[#EBF2FF]"
          label="Active Assignment"
          value={careCase ? careCase.patientName : '—'}
        />
        <StatCard
          icon={<Clock className="w-5 h-5 text-amber-600" />}
          iconBg="bg-amber-50"
          label="Hourly Updates"
          value={careCase ? `${sentCount} of ${slots.length} hours` : '—'}
          sub={careCase ? 'sent this shift' : undefined}
        />
      </div>

      {profileLoading ? (
        <div className="h-48 bg-white border border-[#DCE6F7] rounded-2xl animate-pulse" />
      ) : !careCase ? (
        <GetStarted profile={profile} onGo={onGo} />
      ) : (
        <>
          {/* Phones: check in / out first. (On a computer it's in the Active Assignment card.) */}
          <div className="xl:hidden">
            <CheckInCard
              careCase={careCase}
              todayRecord={todayRecord}
              openShift={openShift}
              busy={checkInBusy}
              error={attendanceError}
              now={now}
              onCheckIn={onCheckIn}
              onCheckOut={onCheckOut}
            />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 space-y-6 order-2 xl:order-1">
              <ActiveAssignmentCard
                careCase={careCase}
                openShift={openShift}
                checkedOutToday={checkedOutToday}
                checkInBusy={checkInBusy}
                onCheckIn={onCheckIn}
                onViewDetails={() => onGo('assignment')}
              />
              <AttendanceOverview
                careCase={careCase}
                attendance={attendance}
                todayRecord={todayRecord}
                openShift={openShift}
                today={today}
                now={now}
              />
              <RecentActivity
                patientName={careCase.patientName}
                attendance={attendance}
                logs={logs}
                reports={reports}
                now={now}
                onViewAll={() => onGo('hourly')}
              />
            </div>
            <div className="xl:col-span-5 space-y-6 order-1 xl:order-2">
              <Card className="p-5 sm:p-6">
                <CardHeader
                  icon={Clock}
                  title="Hourly Updates"
                  right={
                    openShift ? (
                      <Pill tone="green" dot>
                        Live
                      </Pill>
                    ) : (
                      <Pill tone="slate">Off duty</Pill>
                    )
                  }
                />
                <HourlyTimeline
                  shiftType={careCase.shiftType}
                  shiftDate={shiftDate}
                  logs={logs}
                  now={now}
                  onPickSlot={openShift ? onPickSlot : undefined}
                  className="mt-3 max-h-[360px] overflow-y-auto pr-1"
                />
              </Card>
              <DailyReportForm
                careCase={careCase}
                workerUid={props.workerUid}
                workerName={props.workerName}
                reportDate={shiftDate}
                reports={reports}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const GetStarted: React.FC<{ profile: WorkerProfile | null; onGo: (s: WorkerSection) => void }> = ({
  profile,
  onGo,
}) => {
  if (!profile) {
    return (
      <Card className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
        <UserRound className="w-10 h-10 text-[#1E50C8] shrink-0" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-[#0B1F52]">Complete your profile to start</h2>
          <p className="text-sm text-slate-600 mt-1">
            Add your experience, BNMC or training certificate number and NID. Carepoint checks them
            and verifies you.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onGo('profile')}
          className="px-5 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl"
        >
          Fill in my profile
        </button>
      </Card>
    );
  }
  if (profile.verificationStatus !== 'verified') {
    const suspended = profile.verificationStatus === 'suspended';
    return (
      <Card className="p-6 sm:p-8 flex items-start gap-4">
        <ShieldAlert
          className={`w-9 h-9 shrink-0 ${suspended ? 'text-red-600' : 'text-amber-600'}`}
        />
        <div>
          <h2 className="text-lg font-bold text-[#0B1F52]">
            {suspended ? 'Your account is on hold' : 'Your profile is being checked'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {suspended
              ? 'Please contact Carepoint to continue working.'
              : 'Carepoint is checking your documents. Once you are verified you can take care requests and your patients will appear here.'}
          </p>
        </div>
      </Card>
    );
  }
  return (
    <Card className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
      <BriefcaseMedical className="w-10 h-10 text-[#1E50C8] shrink-0" />
      <div className="flex-1">
        <h2 className="text-lg font-bold text-[#0B1F52]">No patient assigned yet</h2>
        <p className="text-sm text-slate-600 mt-1">
          When Carepoint assigns you to a family, your check-in, hourly updates and daily report
          appear here.
        </p>
      </div>
      <button
        type="button"
        onClick={() => onGo('jobs')}
        className="px-5 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-xl"
      >
        Find care requests
      </button>
    </Card>
  );
};
