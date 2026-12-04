import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, UserMinus, UserPlus } from 'lucide-react';
import { STAFF_ROLE_LABELS, STAFF_ROLES, StaffMember, StaffRole } from '../types/care';
import { setStaffRole, subscribeStaff } from '../services/roles';

interface TeamRolesPanelProps {
  user: User;
}

/** Super admin screen: add Carepoint staff and change or remove their roles. */
export const TeamRolesPanel: React.FC<TeamRolesPanelProps> = ({ user }) => {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('care_manager');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => subscribeStaff(setStaff), []);

  const run = async (action: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await action();
      setNotice(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the role.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    void run(async () => {
      await setStaffRole(user, clean, role);
      setEmail('');
    }, `${clean} is now ${STAFF_ROLE_LABELS[role]}. They should sign out and sign in again to see it.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Add a team member</h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            The person must sign in to Carepoint once with this email before you can give them a
            role. Care Managers, Nurse Supervisors and Finance can use the admin panel; only the
            Super Admin can manage the team.
          </p>
        </div>
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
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
            <UserPlus className="w-4 h-4" />
            Give role
          </button>
        </form>
        {notice && (
          <p className="text-xs text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {notice}
          </p>
        )}
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>

      <div className="bg-white border border-[#DCE6F7] rounded-xl divide-y divide-slate-100">
        {staff.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">No team members yet.</p>
        ) : (
          staff.map((m) => (
            <div
              key={m.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{m.displayName || m.email}</p>
                <p className="text-xs font-mono text-slate-600">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={m.role}
                  disabled={busy || m.uid === user.uid}
                  aria-label={`Role for ${m.email}`}
                  onChange={(e) => {
                    const next = e.target.value as StaffRole;
                    void run(
                      () => setStaffRole(user, m.email, next),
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
                {m.uid !== user.uid && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => setStaffRole(user, m.email, null),
                        `${m.email} no longer has staff access.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
