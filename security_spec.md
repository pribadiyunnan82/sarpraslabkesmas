# Sarpras OS Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Master Gate Isolation**: Every subcollection document (`rooms`, `assets`, `loans`, `maintenance`, `activities`) belongs to a parent `/workspaces/{workspaceId}` document whose `ownerId` matches `request.auth.uid` (or the verified bootstrapped admin).
2. **Identity Integrity**: On creation, `ownerId` must equal `request.auth.uid` and `request.auth.token.email_verified == true`. On update, `ownerId` and `createdAt` are immutable.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on update.
4. **Relational Existence**: An `Asset` must reference an existing `Room` (`roomId`) within the same workspace; a `Loan` and a `Maintenance` ticket must reference an existing `Asset` (`assetId`) within the same workspace.
5. **Terminal State Locking**: Once a `Loan` has `status == 'Dikembalikan'` or a `Maintenance` record has `status in ['Selesai', 'Dibatalkan']`, standard non-admin updates are blocked.
6. **Strict Schema Enforcement**: Every document must pass `keys().hasAll(...)` and `keys().hasOnly(...)` along with explicit `.size()` bounds on all strings.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write `/workspaces/u1/assets/a1` with `auth == null`.
2. **Unverified Email Spoofing**: Write with `email == 'pribadiyunnan82@gmail.com'` and `email_verified == false`.
3. **Cross-Workspace Horizontal Escalation**: Authenticated `userB` reads or creates an asset under `/workspaces/userA/assets/a1`.
4. **Identity Spoofing on Create**: `userA` creates a room under `/workspaces/userA/rooms/r1` with `ownerId: 'userB'`.
5. **Ghost / Shadow Field Injection**: `userA` sends an extra undeclared field `isApprovedAdmin: true` in an `Asset` payload.
6. **Invalid ID Poisoning**: `userA` attempts to write to `/workspaces/userA/assets/bad$id!@#` or an ID > 128 chars.
7. **Resource Exhaustion (1MB String)**: `userA` sends a 5,000-character string in `Asset.name`.
8. **Orphaned Asset Creation**: `userA` creates an `Asset` referencing a non-existent `roomId: 'missing-room'`.
9. **Immutable Timestamp Tampering**: `userA` updates an `Asset` while changing `createdAt` or setting `updatedAt` to a past timestamp.
10. **Terminal Loan Mutation**: `userA` (non-admin) tries to change a `Loan` whose `status` is already `'Dikembalikan'` back to `'Dipinjam'`.
11. **Terminal Maintenance Mutation**: `userA` (non-admin) tries to mutate `actualCost` on a `Maintenance` ticket whose `status` is `'Selesai'`.
12. **Blanket List Query Scraping**: `userB` runs a `list` query on `/workspaces/userA/assets` without `ownerId == request.auth.uid`.
