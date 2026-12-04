# ShebaCare BD Security Specification (Phase 0)

## 1. Data Invariants
1. **Self-Assigned Privilege Prevention**: A user registering a `workers/{workerId}` profile MUST set `verificationStatus == 'pending'` and `uid == request.auth.uid`. Only an agency Super Admin (`isAdmin()`) can transition `verificationStatus` to `'verified'` or `'suspended'`.
2. **PII Isolation**: Phone numbers, street addresses, NID references, and email addresses are stored in `/private/*` subcollections (`users/{id}/private/contact`, `workers/{id}/private/kyc`, `careRequests/{id}/private/contact`, `careCases/{id}/private/details`) and are strictly inaccessible to general visitors or non-assigned workers.
3. **Master Gate on Applications**: Only a verified worker (`workers/$(request.auth.uid).verificationStatus == 'verified'`) may create a `careRequests/{requestId}/applications/{workerId}` document, and only if `workerId == request.auth.uid` and the parent `careRequest.status == 'open'`.
4. **Master Gate on Hourly & End-of-Day Logs**: A `careCases/{caseId}/hourlyLogs/{logId}` or `dailyReports/{reportId}` document may ONLY be created by the currently assigned worker (`get(careCases/caseId).data.assignedWorkerId == request.auth.uid`) while `status == 'active'`, or by an Admin.
5. **Terminal State Locking**: Once a `careRequest` reaches `'assigned'` or `'cancelled'`, or a `careCase` reaches `'completed'`, non-admin users cannot mutate it.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
7. **Zero Query Trust**: Every `allow list` rule evaluates `resource.data` against `request.auth` or verified public status without any `get()` or `exists()` calls.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Verification Spoof**: Worker submits `workers/{uid}` on create with `verificationStatus: 'verified'`. -> `PERMISSION_DENIED`.
2. **Worker Rate/Verification Tampering**: Worker updates `workers/{uid}` trying to change `verificationStatus` from `'pending'` to `'verified'`. -> `PERMISSION_DENIED`.
3. **Ghost Field Shadow Write**: Client creates `careRequests/{id}` with extra field `isPriorityVip: true`. -> `PERMISSION_DENIED`.
4. **Unverified Worker Applying to Case**: Pending worker creates `careRequests/{reqId}/applications/{uid}`. -> `PERMISSION_DENIED`.
5. **Impersonated Worker Application**: Verified worker A creates `careRequests/{reqId}/applications/{workerB_uid}` with `workerUid: workerB_uid`. -> `PERMISSION_DENIED`.
6. **Orphaned Hourly Log**: Non-assigned worker tries to create `careCases/{caseId}/hourlyLogs/{logId}`. -> `PERMISSION_DENIED`.
7. **Completed Case Log Injection**: Assigned worker tries to add an `hourlyLog` after `careCase.status` is `'completed'`. -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Client creates `careRequests/{id}` with backdated `createdAt: "2020-01-01T00:00:00Z"`. -> `PERMISSION_DENIED`.
9. **PII Scraping on Worker KYC**: Signed-in client calls `getDoc(doc(db, 'workers', otherUid, 'private', 'kyc'))`. -> `PERMISSION_DENIED`.
10. **Unverified Email Admin Spoof**: Token with `email: 'olaondj@gmail.com'` and `email_verified: false` reads `admins`. -> `PERMISSION_DENIED`.
11. **ID Poisoning**: Client writes to `careRequests/{1500_char_invalid_id}` or `careRequests/bad$id`. -> `PERMISSION_DENIED`.
12. **Family Log Tampering**: Family member tries to edit or delete a nurse's `hourlyLogs` or `dailyReports`. -> `PERMISSION_DENIED`.
