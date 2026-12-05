import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, MailPlus, UserMinus, X } from 'lucide-react';
import { STAFF_ROLE_LABELS, STAFF_ROLES, StaffInvite, StaffMember, StaffRole } from '../types/care';
import {
  cancelStaffInvite,
  changeStaffRole,
  inviteStaff,
  removeStaff,
  subscribeStaff,
  subscribeStaffInvites,
} from '../services/roles';
import { friendlyErrorMessage } from '../firebase';
import { staffInviteEmail } from '../lib/inviteEmail';
import { SendInviteButtons } from './SendInviteButtons';

interface TeamRolesPanelProps {
  user: User;
}

/** Super admin screen: invite Carepoint staff, change their roles, or remove them. */
export const TeamRolesPanel: React.FC<TeamRolesPanelProps> = ({ user }) => {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('care_manager');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [justInvited, setJustInvited] = useState<{ email: string; role: StaffRole } | null>(null);

  useEffect(() => subscribeStaff(setStaff), []);
  useEffect(() => subscribeStaffInvites(setInvites), []);

  const run = async (action: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setNotice('');
    setError('');
    setJustInvited(null);
    try {
      await action();
      setNotice(successMessage);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    if (staff.some((m) => m.email === clean)) {
      setError(`${clean} is already on the team. Change their role in the list below.`);
      return;
    }
    if (invites.some((i) => i.email === clean)) {
      setError(`${clean} is already invited. Use "Send invite on Gmail" in the list below.`);
      return;
    }
    void run(async () => {
      await inviteStaff(user.uid, clean, role);
      setEmail('');
      setJustInvited({ email: clean, role });
    }, `Invited ${clean} as ${STAFF_ROLE_LABELS[role]}. They get access when they sign in to Carepoint with that Google account.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Invite a team member</h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Enter the Google email they will sign in with. Care Managers, Nurse Supervisors and
            Finance can use the admin panel; only the Super Admin can manage the team.
          </p>
        </div>
        <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@gmail.com"
            aria-label="Team member email"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg flex-1"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            aria-label="Role"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {STAFF_ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-lg"
          >
            <MailPlus className="w-4 h-4" />
            Invite
          </button>
        </form>
        {notice && (
          <p className="text-xs text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {notice}
          </p>
        )}
        {justInvited && notice && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-700">Send them the invite email:</span>
            <SendInviteButtons
              email={staffInviteEmail({
                to: justInvited.email,
                roleLabel: STAFF_ROLE_LABELS[justInvited.role],
              })}
            />
          </div>
        )}
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>

      {invites.length > 0 && (
        <div className="bg-white border border-[#DCE6F7] rounded-xl divide-y divide-slate-100">
          <p className="px-4 py-3 text-xs font-semibold text-slate-700">
            Waiting to sign in ({invites.length})
          </p>
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-mono text-slate-900">{inv.email}</p>
                <p className="text-xs text-slate-600">{STAFF_ROLE_LABELS[inv.role]}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SendInviteButtons
                  email={staffInviteEmail({
                    to: inv.email,
                    roleLabel: STAFF_ROLE_LABELS[inv.role],
                  })}
                  compact
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => cancelStaffInvite(inv.email),
                      `Invite for ${inv.email} cancelled.`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel invite
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-[#DCE6F7] rounded-xl divide-y divide-slate-100">
        <p className="px-4 py-3 text-xs font-semibold text-slate-700">Team ({staff.length})</p>
        {staff.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">No team members yet.</p>
        ) : (
          staff.map((m) => {
            const isMe = m.uid === user.uid;
            return (
              <div
                key={m.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {m.displayName || m.email}
                    {isMe && <span className="ml-2 text-xs font-normal text-slate-500">(you)</span>}
                  </p>
                  <p className="text-xs font-mono text-slate-600">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={m.role}
                    disabled={busy || isMe}
                    aria-label={`Role for ${m.email}`}
                    onChange={(e) => {
                      const next = e.target.value as StaffRole;
                      void run(
                        () => changeStaffRole(m.uid, next),
                        `${m.email} is now ${STAFF_ROLE_LABELS[next]}.`
                      );
                    }}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {STAFF_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  {!isMe && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(() => removeStaff(m.uid), `${m.email} no longer has staff access.`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
