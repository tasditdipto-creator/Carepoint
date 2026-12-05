import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, UserPlus, X } from 'lucide-react';
import { WORKER_TYPE_LABELS, WorkerInvite, WorkerType } from '../types/care';
import {
  cancelWorkerInvite,
  inviteWorker,
  subscribeWorkerInvites,
} from '../services/workerInvites';
import { workerInviteEmail } from '../lib/inviteEmail';
import { friendlyErrorMessage } from '../firebase';
import { SendInviteButtons } from './SendInviteButtons';

type InviteDetails = Pick<WorkerInvite, 'email' | 'fullName' | 'workerType'>;

const emailFor = (inv: InviteDetails) =>
  workerInviteEmail({ to: inv.email, fullName: inv.fullName, workerType: inv.workerType });

interface WorkerInvitesPanelProps {
  user: User;
}

/**
 * Super admin: invite a nurse or caregiver by Gmail. When they sign in with that Google account
 * they see only the Worker Portal. They fill in their profile, then appear in the list below
 * as "Pending" for verification as usual.
 */
export const WorkerInvitesPanel: React.FC<WorkerInvitesPanelProps> = ({ user }) => {
  const [invites, setInvites] = useState<WorkerInvite[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [workerType, setWorkerType] = useState<WorkerType>('nurse');
  const [busy, setBusy] = useState(false);
  const [justInvited, setJustInvited] = useState<InviteDetails | null>(null);
  const [error, setError] = useState('');

  useEffect(() => subscribeWorkerInvites(setInvites), []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    const name = fullName.trim();
    setError('');
    setJustInvited(null);
    if (!clean || name.length < 2) {
      setError('Enter their Gmail address and full name.');
      return;
    }
    if (invites.some((i) => i.email === clean)) {
      setError(`${clean} is already invited. Use "Send invite on Gmail" in the list below.`);
      return;
    }
    setBusy(true);
    try {
      await inviteWorker(user.uid, clean, name, workerType);
      setJustInvited({ email: clean, fullName: name, workerType });
      setEmail('');
      setFullName('');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (inviteEmail: string) => {
    setError('');
    setBusy(true);
    try {
      await cancelWorkerInvite(inviteEmail);
      if (justInvited?.email === inviteEmail) setJustInvited(null);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE6F7] rounded-xl p-6 space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">Invite a nurse or caregiver</h3>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
          They get an email with a link. When they sign in with this Gmail they see only the Worker
          Portal, fill in their profile and documents, and then appear below as
          &ldquo;Pending&rdquo; for you to verify.
        </p>
      </div>

      <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <input
          type="email"
          required
          maxLength={160}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@gmail.com"
          aria-label="Worker's Gmail address"
          className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <input
          type="text"
          required
          minLength={2}
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          aria-label="Worker's full name"
          className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <select
          value={workerType}
          onChange={(e) => setWorkerType(e.target.value as WorkerType)}
          aria-label="Nurse or caregiver"
          className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="nurse">{WORKER_TYPE_LABELS.nurse}</option>
          <option value="caregiver">{WORKER_TYPE_LABELS.caregiver}</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-lg"
        >
          <UserPlus className="w-4 h-4" />
          Invite
        </button>
      </form>

      {justInvited && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
          <p className="text-xs text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            Saved. Now send {justInvited.fullName} the invite email:
          </p>
          <SendInviteButtons email={emailFor(justInvited)} />
        </div>
      )}
      {error && <p className="text-xs text-red-700">{error}</p>}

      {invites.length > 0 && (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
          <p className="px-4 py-2.5 text-xs font-semibold text-slate-700">
            Invited, not signed in yet ({invites.length})
          </p>
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {inv.fullName}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    · {WORKER_TYPE_LABELS[inv.workerType]}
                  </span>
                </p>
                <p className="text-xs font-mono text-slate-600">{inv.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <SendInviteButtons email={emailFor(inv)} compact />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancel(inv.email)}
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
    </div>
  );
};
