import React from 'react';
import { Mail } from 'lucide-react';
import { gmailComposeUrl, InviteEmail, mailtoUrl } from '../lib/inviteEmail';

interface SendInviteButtonsProps {
  email: InviteEmail;
  /** Smaller button for lists. */
  compact?: boolean;
}

/**
 * "Send invite on Gmail": opens Gmail with the invite already written; the inviter presses Send.
 * "Other email app" opens the device's default email app with the same email.
 */
export const SendInviteButtons: React.FC<SendInviteButtonsProps> = ({ email, compact }) => (
  <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
    <a
      href={gmailComposeUrl(email)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 font-semibold text-white bg-[#1E50C8] hover:bg-[#1A45AD] rounded-lg whitespace-nowrap transition-colors ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
      }`}
    >
      <Mail className="w-3.5 h-3.5" />
      Send invite on Gmail
    </a>
    <a href={mailtoUrl(email)} className="text-xs text-[#1E50C8] hover:underline whitespace-nowrap">
      Other email app
    </a>
  </span>
);
