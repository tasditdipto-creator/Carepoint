import React, { useState } from 'react';
import { CheckCircle2, MailPlus } from 'lucide-react';
import { CareCase } from '../types/care';
import { syncCaseFamilyEmails } from '../services/careService';
import { familyInviteEmail } from '../lib/inviteEmail';
import { friendlyErrorMessage } from '../firebase';
import { SendInviteButtons } from './SendInviteButtons';

interface CaseFamilyAccessProps {
  careCase: CareCase;
  /** The signed-in person's email (they can't remove themselves). */
  myEmail: string;
  /** Shown in the invite email, e.g. "Tanvir" or "The Carepoint team". */
  inviterName: string;
}

const MAX_FAMILY = 6;

/**
 * Family members who can see a patient's care updates (up to 6 Gmail addresses).
 * Used by the family member who booked (Family Monitor) and by Carepoint staff (admin panel).
 * After adding someone, "Send invite on Gmail" opens Gmail with the invite ready to send.
 */
export const CaseFamilyAccess: React.FC<CaseFamilyAccessProps> = ({
  careCase,
  myEmail,
  inviterName,
}) => {
  const [newEmail, setNewEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [justAdded, setJustAdded] = useState('');
  const [error, setError] = useState('');
  const me = myEmail.trim().toLowerCase();
  const emails = careCase.familyEmails;
  const full = emails.length >= MAX_FAMILY;

  const inviteFor = (to: string) =>
    familyInviteEmail({ to, patientName: careCase.patientName, inviterName });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    setError('');
    setJustAdded('');
    if (!clean) return;
    if (emails.includes(clean)) {
      setError(`${clean} can already see updates. Use "Send invite on Gmail" next to their email.`);
      return;
    }
    if (full) {
      setError(`Up to ${MAX_FAMILY} family members. Remove one first.`);
      return;
    }
    setSaving(true);
    try {
      await syncCaseFamilyEmails(careCase, [...emails, clean]);
      setNewEmail('');
      setJustAdded(clean);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (email: string) => {
    setError('');
    setSaving(true);
    try {
      await syncCaseFamilyEmails(
        careCase,
        emails.filter((x) => x !== email)
      );
      if (justAdded === email) setJustAdded('');
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">
          Family members who can see updates ({emails.length}/{MAX_FAMILY})
        </p>
        <p className="text-xs text-slate-600 mt-0.5">
          They sign in with Google using this Gmail address and see only the Family Monitor for{' '}
          {careCase.patientName}. They don&apos;t see the home address or phone numbers.
        </p>
      </div>

      {emails.length > 0 && (
        <div className="divide-y divide-slate-100 border border-[#DCE6F7] rounded-lg">
          {emails.map((em) => (
            <div
              key={em}
              className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <span className="text-xs font-mono text-slate-800 break-all">{em}</span>
              <span className="flex flex-wrap items-center gap-3">
                {em === me ? (
                  <span className="text-xs text-slate-500">You</span>
                ) : (
                  <SendInviteButtons email={inviteFor(em)} compact />
                )}
                {em !== me && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemove(em)}
                    className="text-xs font-semibold text-red-700 hover:underline disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          required
          maxLength={160}
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="Family member's Gmail"
          aria-label="Family member's Gmail address"
          className="px-3 py-2 text-xs border border-[#C9DAFB] rounded-lg sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#1E50C8]"
        />
        <button
          type="submit"
          disabled={saving || full}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
        >
          <MailPlus className="w-3.5 h-3.5" />
          Add family member
        </button>
      </form>

      {justAdded && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-2">
          <p className="text-xs text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {justAdded} can now see updates. Send them the invite email:
          </p>
          <SendInviteButtons email={inviteFor(justAdded)} />
        </div>
      )}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
};
