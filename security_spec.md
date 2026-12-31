# Security Specification — Don Phut Elderly Care Dashboard

## 1. Data Invariants
1. **Identity & PII Isolation**: User profiles (`/users/{uid}`) contain email addresses and must only be readable (`get`) by the owning user or an `admin`. Listing all users is restricted strictly to `admin`.
2. **No Self-Privilege Escalation**: A newly registered user creating `/users/{uid}` must have `role == 'staff'`, `status == 'active'`, and `uid == request.auth.uid`, unless verified as the bootstrapped admin email (`banree01747@gmail.com` with `email_verified == true`). Users cannot alter their own `role` or `status`.
3. **Active Role Gate**: Operational collections (`healthUnits`, `monthlyMetrics`, `riskAlerts`, `executiveReports`, `hdcConfigs`) require a signed-in user with a verified email and an active profile (`status == 'active'`).
4. **Role Partitioning**:
   - `admin`: full management of users, health units, metrics, alerts, reports, and HDC config.
   - `executive`: read all dashboards, approve monthly reports (`executiveReports`), cannot mutate raw HDC config or user roles.
   - `staff`: read all dashboards, create/update `monthlyMetrics`, create/update `riskAlerts` (until resolved), and generate draft `executiveReports` (cannot approve or alter `hdcConfigs` or user roles).
5. **Relational & Mathematical Integrity**:
   - `monthlyMetrics`: `adlScreened <= totalElderly`, `adlSocial + adlHome + adlBed <= adlScreened`, `dmControlled <= dmTotal`, `htControlled <= htTotal`, `ltcCarePlan <= ltcTarget`, and `unitId` must exist in `/healthUnits/{unitId}`.
   - `riskAlerts`: `unitId` must exist in `/healthUnits/{unitId}` and `createdBy == request.auth.uid`.
6. **Terminal State Locking**:
   - Once a `riskAlerts` document has `status == 'resolved'`, non-admins cannot reopen or modify it.
   - Once an `executiveReports` document has `status == 'approved'`, non-admins cannot modify or revert it.
7. **Temporal Integrity & Path Hardening**:
   - Every document ID path parameter matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
   - `createdAt == request.time` on creation and immutable on update; `updatedAt == request.time` on both create and update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Registration**: New user creates `/users/u1` with `{ role: "admin" }`.
2. **Email Spoof Admin**: Unverified token (`email_verified: false`) claims `email: "banree01747@gmail.com"` and reads `/users`.
3. **PII Blanket Read**: Regular staff user calls `get(/users/otherUid)`.
4. **Shadow Field Injection**: Staff creates `/riskAlerts/a1` with extra field `{ isVerified: true }`.
5. **Role Escalation Update**: Staff updates own `/users/u1` with `{ role: "executive" }`.
6. **ID Poisoning**: Creating `/riskAlerts/<200-char-invalid-id>` containing spaces or slashes.
7. **Orphaned Unit Reference**: Creating `/monthlyMetrics/m1` with `unitId: "DP-999"` (non-existent unit).
8. **Impossible ADL Math**: Creating `/monthlyMetrics/m2` with `adlSocial + adlHome + adlBed > adlScreened`.
9. **Staff Report Approval**: Staff updates `/executiveReports/r1` to `{ status: "approved" }`.
10. **Terminal State Reopen**: Staff updates a `resolved` alert back to `open`.
11. **Forged Timestamp**: Client creates `/riskAlerts/a2` with hardcoded `createdAt` instead of `request.time`.
12. **Oversized Payload / Value Poisoning**: Updating `resolutionNote` on `/riskAlerts/a1` with a 5000-character string or non-string value.
