import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Eye,
  Lock,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  Attendance,
  CareCase,
  CareRequest,
  CareRequestPrivateContact,
  CaseStatus,
  DailyReport,
  HourlyLog,
  OVERALL_CONDITION_LABELS,
  PATIENT_CATEGORY_LABELS,
  REQUEST_STATUS_LABELS,
  SHIFT_TYPE_LABELS,
  STAFF_ROLE_LABELS,
  StaffRole,
  WorkerApplication,
  WorkerPrivateKyc,
  WorkerProfile,
} from '../types/care';
import {
  adminUpdateWorkerVerification,
  assignWorkerAndLaunchCase,
  getCareRequestPrivateContact,
  getWorkerPrivateKyc,
  sendBackRequest,
  subscribeAllCareCasesAdmin,
  subscribeAllCareRequestsAdmin,
  subscribeAllWorkersAdmin,
  subscribeCaseDailyReports,
  subscribeCaseHourlyLogs,
  subscribeRequestApplicationsAdmin,
  updateCaseStatus,
} from '../services/careService';
import { subscribeCaseAttendance } from '../services/attendance';
import { hasVitals, timeOf } from '../lib/shift';
import { formatRequestPrice, RequestPlanDetails } from './RequestPlanDetails';
import { TeamRolesPanel } from './TeamRolesPanel';
import { WorkerInvitesPanel } from './WorkerInvitesPanel';
import { CaseFamilyAccess } from './CaseFamilyAccess';

interface AdminPanelProps {
  user: User | null;
  isAdmin: boolean;
  staffRole: StaffRole | null;
  onSignIn: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ user, isAdmin, staffRole, onSignIn }) => {
  const [tab, setTab] = useState<'workers' | 'requests' | 'cases' | 'team'>('workers');
  const isSuperAdmin = staffRole === 'super_admin';

  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [requests, setRequests] = useState<CareRequest[]>([]);
  const [cases, setCases] = useState<CareCase[]>([]);

  const [kycMap, setKycMap] = useState<Record<string, WorkerPrivateKyc | null>>({});
  const [reqContactMap, setReqContactMap] = useState<Record<string, CareRequestPrivateContact | null>>({});
  const [appsByReq, setAppsByReq] = useState<Record<string, WorkerApplication[]>>({});
  const [selectedWorkerForReq, setSelectedWorkerForReq] = useState<Record<string, string>>({});
  const [patientNameForReq, setPatientNameForReq] = useState<Record<string, string>>({});
  const [dispatchNotice, setDispatchNotice] = useState('');

  // Active case inspection
  const [inspectCaseId, setInspectCaseId] = useState<string>('');
  const [inspectLogs, setInspectLogs] = useState<HourlyLog[]>([]);
  const [inspectReports, setInspectReports] = useState<DailyReport[]>([]);
  const [inspectAttendance, setInspectAttendance] = useState<Attendance[]>([]);

  const [workerStatusFilter, setWorkerStatusFilter] = useState<'all' | 'pending' | 'verified' | 'suspended'>('all');
  const [workerQuery, setWorkerQuery] = useState('');

  useEffect(() => {
    if (!user || !isAdmin) return;
    const u1 = subscribeAllWorkersAdmin(setWorkers);
    const u2 = subscribeAllCareRequestsAdmin(setRequests);
    const u3 = subscribeAllCareCasesAdmin(setCases);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const openReqs = requests.filter(
      (r) => r.status === 'open' || r.status === 'pending_approval'
    );
    const unsubs = openReqs.map((r) =>
      subscribeRequestApplicationsAdmin(r.id, (apps) => {
        setAppsByReq((prev) => ({ ...prev, [r.id]: apps }));
      })
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, isAdmin, requests]);

  const inspectCase = useMemo(
    () => cases.find((c) => c.id === inspectCaseId) || null,
    [cases, inspectCaseId]
  );

  useEffect(() => {
    if (!user || !isAdmin || !inspectCase) {
      setInspectLogs([]);
      setInspectReports([]);
      setInspectAttendance([]);
      return;
    }
    const viewer = { uid: user.uid, email: user.email || '', isAdmin: true };
    const u1 = subscribeCaseHourlyLogs(inspectCase, viewer, setInspectLogs);
    const u2 = subscribeCaseDailyReports(inspectCase, viewer, setInspectReports);
    const u3 = subscribeCaseAttendance(inspectCase, viewer, setInspectAttendance);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [user, isAdmin, inspectCase]);

  const verifiedWorkers = useMemo(
    () => workers.filter((w) => w.verificationStatus === 'verified'),
    [workers]
  );

  const pendingWorkersCount = useMemo(
    () => workers.filter((w) => w.verificationStatus === 'pending').length,
    [workers]
  );

  const openRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'open').length,
    [requests]
  );

  const pendingApprovalCount = useMemo(
    () => requests.filter((r) => r.status === 'pending_approval').length,
    [requests]
  );

  // Requests waiting for approval first, then open ones, then the rest.
  const sortedRequests = useMemo(() => {
    const rank = (r: CareRequest) =>
      r.status === 'pending_approval' ? 0 : r.status === 'open' ? 1 : 2;
    return [...requests].sort((a, b) => rank(a) - rank(b));
  }, [requests]);

  const activeCasesCount = useMemo(
    () => cases.filter((c) => c.status === 'active').length,
    [cases]
  );

  const filteredWorkersAdmin = useMemo(() => {
    return workers.filter((w) => {
      if (workerStatusFilter !== 'all' && w.verificationStatus !== workerStatusFilter) return false;
      if (workerQuery.trim()) {
        const q = workerQuery.toLowerCase();
        const hay = `${w.fullName} ${w.specialty} ${w.licenseOrCertNo} ${w.serviceAreas.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workers, workerStatusFilter, workerQuery]);

  const handleLoadKyc = async (workerId: string) => {
    const kyc = await getWorkerPrivateKyc(workerId);
    setKycMap((prev) => ({ ...prev, [workerId]: kyc }));
  };

  const handleLoadReqContact = async (requestId: string) => {
    const contact = await getCareRequestPrivateContact(requestId);
    setReqContactMap((prev) => ({ ...prev, [requestId]: contact }));
  };

  const handleAssignCase = async (req: CareRequest, workerId: string, applicationId?: string) => {
    const worker = verifiedWorkers.find((w) => w.uid === workerId);
    if (!worker) {
      setDispatchNotice('That worker is not verified (or was suspended). Choose another worker.');
      return;
    }
    const pName =
      patientNameForReq[req.id]?.trim() ||
      req.patientName ||
      `${req.clientFirstName}'s Family Member`;
    await assignWorkerAndLaunchCase({
      request: req,
      worker,
      patientName: pName,
      applicationId,
    });
    setDispatchNotice(`Assigned ${worker.fullName} to ${pName} and activated live Family Monitor.`);
  };

  const handleSendBack = async (req: CareRequest) => {
    await sendBackRequest(req);
    setDispatchNotice(`Request from ${req.clientFirstName} is open again for another worker.`);
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="bg-white border border-[#DCE6F7] rounded-xl p-10">
          <Lock className="w-8 h-8 text-[#1E50C8] mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Super Admin — Agency Owner Console
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Sign in with the authorized agency owner account to verify staff, dispatch care
            requests, and oversee patient reports.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-lg transition-colors"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <div className="bg-white border border-[#DCE6F7] rounded-xl p-10">
          <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto mb-4" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Carepoint Staff Only
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Signed in as <span className="font-mono">{user.email}</span>. This panel is for
            Carepoint staff. If the super admin invited you, make sure you signed in with the
            same Google email they invited.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DCE6F7] pb-6">
        <div>
          <p className="text-xs font-medium text-[#1E50C8]">
            {staffRole ? STAFF_ROLE_LABELS[staffRole] : 'Staff'} — Carepoint Operations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Agency Operations, Verification &amp; Dispatch
          </h1>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 border border-[#DCE6F7] rounded-lg self-start max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('workers')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'workers'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Workers ({workers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'requests'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Client Requests ({requests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cases')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'cases'
                ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Cases &amp; Reports ({cases.length})
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'team'
                  ? 'bg-white text-slate-900 border border-[#DCE6F7]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Team &amp; Roles
            </button>
          )}
        </div>
      </div>

      {/* 4-column Tabular Operations Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#1E3B7E] rounded-2xl bg-obsidian-grid text-white divide-y lg:divide-y-0 lg:divide-x divide-white/10 overflow-hidden">
        <div className="p-6">
          <p className="text-xs font-mono text-blue-200/70">Registered Staff</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
            {workers.length}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-mono text-blue-200/70">Pending KYC Verification</p>
          <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums mt-1">
            {pendingWorkersCount}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-mono text-blue-200/70">Open Client Requests</p>
          <p className="font-mono text-2xl font-bold text-sky-300 tabular-nums mt-1">
            {openRequestsCount}
          </p>
          {pendingApprovalCount > 0 && (
            <p className="text-xs font-mono text-amber-300 mt-1">
              {pendingApprovalCount} waiting for approval
            </p>
          )}
        </div>
        <div className="p-6">
          <p className="text-xs font-mono text-blue-200/70">Active Care Cases</p>
          <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
            {activeCasesCount}
          </p>
        </div>
      </div>

      {dispatchNotice && (
        <div className="p-4 bg-[#EBF2FF] border border-[#C9DAFB] rounded-xl text-sm text-[#0B1F52] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#1E50C8] shrink-0" />
          {dispatchNotice}
        </div>
      )}

      {/* TAB 1: Worker Verification Queue */}
      {tab === 'workers' && (
        <div className="space-y-4">
          {isSuperAdmin && user && <WorkerInvitesPanel user={user} />}
          {workers.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 bg-stone-100 border border-stone-200/90 rounded-xl self-start">
                {(['all', 'pending', 'verified', 'suspended'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setWorkerStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 ${
                      workerStatusFilter === st
                        ? 'bg-white text-slate-950 border border-stone-200/90'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={workerQuery}
                  onChange={(e) => setWorkerQuery(e.target.value)}
                  placeholder="Filter by name, cert, or Dhaka zone..."
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-[#C9DAFB] rounded-xl text-slate-900 w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
                />
              </div>
            </div>
          )}

          {filteredWorkersAdmin.length === 0 ? (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center text-sm text-slate-600">
              {workers.length === 0
                ? 'No nurses or caregivers have registered yet.'
                : 'No staff profiles match this verification status or search filter.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredWorkersAdmin.map((w) => {
                const kyc = kycMap[w.id];
                return (
                  <div
                    key={w.id}
                    className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-900">
                            {w.workerType === 'nurse' ? 'Registered Nurse' : 'Caregiver'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Cert: {w.licenseOrCertNo}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{w.experienceYears} yrs</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            ৳{w.dailyRateBdt.toLocaleString()}/shift
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-1">{w.fullName}</h3>
                        <p className="text-xs text-slate-600 mt-1">
                          {w.specialty} · Areas: {w.serviceAreas.join(', ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded border capitalize ${
                            w.verificationStatus === 'verified'
                              ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                              : w.verificationStatus === 'suspended'
                              ? 'text-red-800 bg-red-50 border-red-200'
                              : 'text-amber-800 bg-amber-50 border-amber-200'
                          }`}
                        >
                          {w.verificationStatus}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleLoadKyc(w.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Private KYC
                        </button>

                        {w.verificationStatus !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => adminUpdateWorkerVerification(w.id, 'verified')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-lg"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Verify &amp; Approve
                          </button>
                        )}

                        {w.verificationStatus !== 'suspended' && (
                          <button
                            type="button"
                            onClick={() => adminUpdateWorkerVerification(w.id, 'suspended')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Suspend
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed">{w.bio}</p>

                    {kyc && (
                      <div className="p-3.5 bg-slate-50 border border-[#DCE6F7] rounded-lg grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 block">Phone</span>
                          <span className="font-mono text-slate-900">{kyc.phone}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">NID Ref</span>
                          <span className="font-mono text-slate-900">{kyc.nidRef}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Email</span>
                          <span className="font-mono text-slate-900">{kyc.email}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Address</span>
                          <span className="text-slate-900">{kyc.fullAddress}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Client Requests & Dispatch */}
      {tab === 'requests' && (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center text-sm text-slate-600">
              No client requests submitted yet.
            </div>
          ) : (
            sortedRequests.map((req) => {
              const contact = reqContactMap[req.id];
              const apps = appsByReq[req.id] || [];
              const chosenApp = apps.find((a) => a.workerUid === req.assignedWorkerId);
              const chosenWorker = verifiedWorkers.find((w) => w.uid === req.assignedWorkerId);
              return (
                <div
                  key={req.id}
                  className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        {PATIENT_CATEGORY_LABELS[req.patientCategory]}
                        <span aria-hidden="true"> · </span>
                        {req.patientAgeLabel}
                        <span aria-hidden="true"> · </span>
                        {req.cityArea}
                        <span aria-hidden="true"> · </span>
                        {SHIFT_TYPE_LABELS[req.shiftType]}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{formatRequestPrice(req)}</span>
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        Client: {req.clientFirstName}
                      </h3>
                      <RequestPlanDetails req={req} className="mt-2" />
                      <p className="text-sm text-slate-700 mt-1">{req.careNeeds}</p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadReqContact(req.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Private Contact
                      </button>
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded border ${
                          req.status === 'pending_approval'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-slate-50 border-[#DCE6F7]'
                        }`}
                      >
                        {REQUEST_STATUS_LABELS[req.status]}
                      </span>
                    </div>
                  </div>

                  {contact && (
                    <div className="p-3.5 bg-slate-50 border border-[#DCE6F7] rounded-lg grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Contact Phone</span>
                        <span className="font-mono text-slate-900">{contact.contactPhone}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Street Address</span>
                        <span className="text-slate-900">{contact.streetAddress}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Family Emails</span>
                        <span className="font-mono text-slate-900">
                          {contact.familyEmails.join(', ') || 'Owner only'}
                        </span>
                      </div>
                      {contact.doctorContact && (
                        <div className="sm:col-span-3">
                          <span className="text-slate-500 block">Attending Doctor</span>
                          <span className="text-slate-900">{contact.doctorContact}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {req.status === 'pending_approval' && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 space-y-1">
                        <p>
                          Client chose{' '}
                          <span className="font-semibold">
                            {chosenWorker?.fullName || chosenApp?.workerName || 'a worker'}
                          </span>{' '}
                          for patient <span className="font-semibold">{req.patientName}</span>.
                        </p>
                        {!chosenWorker && (
                          <p className="text-red-700">
                            This worker is no longer verified. Send the request back so the client
                            can choose again.
                          </p>
                        )}
                        <p>Call the family to confirm the details, then approve to start the care.</p>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={!chosenWorker}
                          onClick={() =>
                            handleAssignCase(req, req.assignedWorkerId, chosenApp?.id)
                          }
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-40 rounded-lg"
                        >
                          Approve &amp; Start Care
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendBack(req)}
                          className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                        >
                          Send Back to Client
                        </button>
                      </div>
                    </div>
                  )}

                  {req.status === 'open' && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      {apps.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-700">
                            Worker Applications ({apps.length})
                          </p>
                          {apps.map((app) => (
                            <div
                              key={app.id}
                              className="p-3 bg-[#EBF2FF]/70 border border-[#C9DAFB] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-slate-900">
                                  {app.workerName}
                                </span>{' '}
                                ({app.workerType}) ·{' '}
                                <span className="font-mono">
                                  ৳{app.proposedRateBdt.toLocaleString()}
                                </span>
                                <p className="text-slate-600 mt-0.5">{app.pitchNote}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAssignCase(req, app.workerUid, app.id)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-lg shrink-0"
                              >
                                Assign Applicant
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={patientNameForReq[req.id] || ''}
                          onChange={(e) =>
                            setPatientNameForReq((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Patient full name (for case record)"
                          className="px-3 py-2 text-xs border border-slate-300 rounded-lg sm:w-56"
                        />
                        <select
                          value={selectedWorkerForReq[req.id] || req.preferredWorkerId || ''}
                          onChange={(e) =>
                            setSelectedWorkerForReq((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white flex-1"
                        >
                          <option value="">Select any verified nurse/caregiver to dispatch...</option>
                          {verifiedWorkers.map((vw) => (
                            <option key={vw.uid} value={vw.uid}>
                              {vw.fullName} ({vw.workerType} · ৳{vw.dailyRateBdt}/shift)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!(selectedWorkerForReq[req.id] || req.preferredWorkerId)}
                          onClick={() =>
                            handleAssignCase(
                              req,
                              selectedWorkerForReq[req.id] || req.preferredWorkerId
                            )
                          }
                          className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg whitespace-nowrap"
                        >
                          Dispatch &amp; Launch Case
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: Active Cases & Live Reports Oversight */}
      {tab === 'cases' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-3">
            {cases.length === 0 ? (
              <div className="bg-white border border-[#DCE6F7] rounded-xl p-8 text-center text-sm text-slate-600">
                No active care cases yet.
              </div>
            ) : (
              cases.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setInspectCaseId(c.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setInspectCaseId(c.id)}
                  className={`bg-white border rounded-xl p-5 cursor-pointer transition-colors ${
                    inspectCaseId === c.id
                      ? 'border-[#1E50C8] ring-1 ring-[#1E50C8]'
                      : 'border-[#DCE6F7] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500">
                        {PATIENT_CATEGORY_LABELS[c.patientCategory]} · {c.cityArea}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{c.patientName}</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Staff: {c.assignedWorkerName} ({c.assignedWorkerType})
                      </p>
                    </div>
                    <select
                      aria-label="Case status"
                      value={c.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateCaseStatus(c.id, e.target.value as CaseStatus)}
                      className="px-2 py-1 text-xs font-medium border border-slate-300 rounded bg-white"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-7">
            {!inspectCase ? (
              <div className="bg-white border border-[#DCE6F7] rounded-xl p-10 text-center text-sm text-slate-600">
                Select a care case on the left to inspect its hourly vitals timeline and end-of-day
                clinical reports.
              </div>
            ) : (
              <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-6">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    {inspectCase.patientName} — Clinical Audit
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Assigned to {inspectCase.assignedWorkerName} · {inspectLogs.length} hourly
                    entries · {inspectReports.length} daily reports
                  </p>
                </div>

                {user && (
                  <div className="pt-4 border-t border-[#DCE6F7]">
                    <CaseFamilyAccess
                      careCase={inspectCase}
                      myEmail={user.email || ''}
                      inviterName="The Carepoint team"
                    />
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-slate-900">Attendance (check-in / out)</h4>
                  {inspectAttendance.length === 0 ? (
                    <p className="text-xs text-slate-500">No check-ins yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {inspectAttendance.slice(0, 7).map((a) => (
                        <div key={a.id} className="py-2 flex justify-between font-mono text-slate-900">
                          <span>{a.shiftDate}</span>
                          <span>
                            In {timeOf(a.checkInAt)} · Out{' '}
                            {a.checkOutAt ? timeOf(a.checkOutAt) : 'not yet'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <h4 className="text-xs font-semibold text-slate-900 pt-2">Recent Hourly Updates</h4>
                  {inspectLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">No hourly logs recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {inspectLogs.slice(0, 8).map((l) => (
                        <div key={l.id} className="py-2.5 space-y-1">
                          <div className="flex justify-between font-mono text-slate-900">
                            <span>
                              {l.logDate} · {l.hourSlot}
                            </span>
                            <span>
                              {hasVitals(l)
                                ? `BP ${l.bloodPressure || '-'} · HR ${l.pulseBpm || '-'} · T ${
                                    l.tempF || '-'
                                  }°F · SpO2 ${l.spo2 || '-'}%`
                                : 'No vitals this hour'}
                            </span>
                          </div>
                          <p className="text-slate-700">
                            {l.activity && <span className="font-semibold">{l.activity}: </span>}
                            {l.notes}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-[#DCE6F7] space-y-3">
                  <h4 className="text-xs font-semibold text-slate-900">End-of-Day Reports</h4>
                  {inspectReports.length === 0 ? (
                    <p className="text-xs text-slate-500">No daily reports recorded yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {inspectReports.map((r) => (
                        <div
                          key={r.id}
                          className="p-3.5 bg-slate-50 border border-[#DCE6F7] rounded-lg text-xs space-y-1"
                        >
                          <div className="flex justify-between font-semibold text-slate-900">
                            <span className="font-mono">{r.reportDate}</span>
                            <span>{OVERALL_CONDITION_LABELS[r.overallCondition]}</span>
                          </div>
                          <p className="text-slate-700">{r.daySummary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Team & Roles (super admin only) */}
      {tab === 'team' && isSuperAdmin && <TeamRolesPanel user={user} />}
    </div>
  );
};
