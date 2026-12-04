/**
 * Creates a super admin invite: staffInvites/{email} with role "super_admin".
 * The person becomes super admin the next time they open Carepoint signed in
 * with that Google account. Run by the "Make super admin" GitHub workflow,
 * which signs in to Google without keys (Workload Identity Federation).
 *
 * The email is read from the workflow's input (not from code) and is never
 * printed in full, because this repository's logs are public.
 */
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function readEmail() {
  if (process.argv[2]) return process.argv[2];
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return '';
  const event = JSON.parse(readFileSync(eventPath, 'utf8'));
  return event?.inputs?.email ?? '';
}

const email = String(readEmail()).trim().toLowerCase();
if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email) || email.length > 160) {
  console.error('Please enter a valid email address.');
  process.exit(1);
}
const masked = email.replace(/^(.).*(@.*)$/, '$1***$2');

initializeApp({ projectId: process.env.PROJECT_ID || 'carepoint-f0e6c' });
const db = getFirestore();
await db.collection('staffInvites').doc(email).set({
  email,
  role: 'super_admin',
  invitedBy: 'github-actions',
  createdAt: FieldValue.serverTimestamp(),
});
console.log(`Done: ${masked} becomes super admin the next time they open Carepoint (refresh the page).`);
