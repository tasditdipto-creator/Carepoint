import { WORKER_TYPE_LABELS, WorkerType } from '../types/care';

/**
 * Invite emails, sent from the inviter's own Gmail (free; no email service needed).
 * The app opens Gmail with the email already written; the inviter presses Send.
 * When Carepoint moves to the Blaze plan these can be sent automatically instead.
 */
export interface InviteEmail {
  to: string;
  subject: string;
  body: string;
}

/** Web address of the live site (e.g. https://carepoint-f0e6c.web.app). */
const siteOrigin = () =>
  typeof window !== 'undefined' ? window.location.origin : 'https://carepoint-f0e6c.web.app';

const SIGN_OFF = 'Thank you,\nCarepoint';

function signInSteps(path: string, email: string): string {
  return [
    `1. Open this link: ${siteOrigin()}${path}`,
    `2. Press "Sign In" and choose this Google account: ${email}`,
  ].join('\n');
}

const SAME_ACCOUNT_NOTE =
  'Please sign in with this same Gmail address. Another account will not have access.';

/** Opens Gmail in the browser (or the Gmail app) with the email ready to send. */
export function gmailComposeUrl(m: InviteEmail): string {
  const q = [
    'view=cm',
    'fs=1',
    `to=${encodeURIComponent(m.to)}`,
    `su=${encodeURIComponent(m.subject)}`,
    `body=${encodeURIComponent(m.body)}`,
  ].join('&');
  return `https://mail.google.com/mail/?${q}`;
}

/** Opens the phone's or computer's default email app instead. */
export function mailtoUrl(m: InviteEmail): string {
  return `mailto:${m.to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}

export function workerInviteEmail(params: {
  to: string;
  fullName: string;
  workerType: WorkerType;
}): InviteEmail {
  const typeLabel = WORKER_TYPE_LABELS[params.workerType];
  const documents =
    params.workerType === 'nurse'
      ? 'your BNMC registration number and NID'
      : 'your training certificate number and NID';
  return {
    to: params.to,
    subject: `Carepoint invites you to join as a ${typeLabel}`,
    body: [
      `Hello ${params.fullName},`,
      '',
      `Carepoint has invited you to join our team as a ${typeLabel.toLowerCase()}.`,
      '',
      'How to join:',
      signInSteps('/worker', params.to),
      `3. Fill in your profile with ${documents}. Our team will check them and verify you.`,
      '',
      SAME_ACCOUNT_NOTE,
      '',
      SIGN_OFF,
    ].join('\n'),
  };
}

export function staffInviteEmail(params: { to: string; roleLabel: string }): InviteEmail {
  return {
    to: params.to,
    subject: `You're invited to the Carepoint team (${params.roleLabel})`,
    body: [
      'Hello,',
      '',
      `You have been invited to the Carepoint team as ${params.roleLabel}.`,
      '',
      signInSteps('/admin', params.to),
      '',
      SAME_ACCOUNT_NOTE,
      '',
      SIGN_OFF,
    ].join('\n'),
  };
}

export function familyInviteEmail(params: {
  to: string;
  patientName: string;
  inviterName: string;
}): InviteEmail {
  return {
    to: params.to,
    subject: `See ${params.patientName}'s care updates on Carepoint`,
    body: [
      'Hello,',
      '',
      `${params.inviterName} has added you as a family member for ${params.patientName}'s care with Carepoint. You can see the nurse or caregiver's hourly updates and daily reports.`,
      '',
      signInSteps('/family', params.to),
      '',
      SAME_ACCOUNT_NOTE,
      '',
      SIGN_OFF,
    ].join('\n'),
  };
}
