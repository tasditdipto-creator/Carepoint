# Carepoint Security Specification

The rules live in `firestore.rules`. Every item below is checked by an automated test in
`tests/firestore.rules.test.ts` (run with `npm run test:rules`; also runs on GitHub for every push).

## 1. Who is who
- **Staff roles** (`super_admin`, `care_manager`, `nurse_supervisor`, `finance`) are Firebase Auth custom claims.
  Only the server can set them (`server/admin.ts`). The first super admin comes from the server setting
  `SUPER_ADMIN_EMAIL`. No email address is written in the rules or the app code.
- **Clients** own their care requests. **Workers** own their profile. **Family viewers** are the emails a client invites.

## 2. Data invariants
1. **No self-verification**: a new `workers/{uid}` profile must be `pending` with `uid == request.auth.uid`. Only staff can verify or suspend.
2. **Private data is separate**: phone numbers, addresses, NID and emails live in `private/*` subcollections
   (`users/{id}/private/contact`, `workers/{id}/private/kyc`, `careRequests/{id}/private/contact`, `careCases/{id}/private/details`).
3. **Only verified workers apply**, only in their own name, and only to `open` requests.
4. **Agency approval before care starts**: a client can only move a request from `open` to `pending_approval`
   by choosing a verified worker. Only staff can set `assigned` and create the `careCases` document, in the same batch.
5. **Address after assignment**: the chosen worker can read the client's private contact only when the request is `assigned`.
6. **Invited family viewers** can read the case, hourly logs and daily reports, but not `careCases/{id}/private/details`
   (address, emergency phone, doctor contact).
7. **Logs**: only the assigned worker (or staff) writes hourly logs and daily reports, only while the case is `active`,
   and each one must carry exactly the case's `familyEmails` list. Families cannot edit clinical entries.
8. **Locked states**: non-staff cannot change a request after `assigned`/`cancelled`, or a case after `completed`.
9. **Timestamps**: `createdAt`/`updatedAt` must equal the server time.
10. **Staff directory** (`staff/*`) is written only by the server; only the super admin can list it.
11. **Valid ids**: 1–128 characters, letters, numbers, `_` and `-` only.

## 3. Attack cases (all must be denied)
1. Worker registers as already verified.
2. Worker changes their own verification status.
3. Extra "ghost" field on a care request (e.g. `isPriorityVip`).
4. Unverified worker applies to a request.
5. Worker applies in another worker's name.
6. Non-assigned worker writes an hourly log.
7. Hourly log after the case is completed.
8. Back-dated `createdAt`.
9. Someone else reads a worker's private KYC.
10. Signed-in user with no staff role lists all cases or the staff list (an email alone gives no power).
11. Invalid or very long document id.
12. Family member or client edits a nurse's clinical log.
13. Client sets a request to `assigned` or creates a care case directly.
14. Chosen worker reads the client's address while approval is pending.
15. Invited family viewer reads the case's private address details.
16. Worker adds an extra email to a log's family list.
