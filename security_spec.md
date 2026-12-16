# FOOTBALL IQ — Firestore Security Specification & Red-Team Payloads

## Data Invariants
1. Public profiles (`/users/{uid}`) contain zero PII; email and personal preferences are strictly isolated in `/users/{uid}/private/{docId}` readable only by `request.auth.uid == userId || isAdmin()`.
2. Users cannot self-inflate `level`, `xp`, `totalPoints`, or `trophiesCount` on `/users/{uid}` or `totalPoints` on `/fantasyTeams/{teamId}`.
3. Locked fantasy teams (`isLocked == true`) cannot be modified by non-admin owners.
4. Private competitions (`/competitions/{compId}`) are readable only by their owner, current members (`request.auth.uid in memberUids`), or verified Admin.
5. Admin access requires `request.auth.token.email_verified == true` and either the owner email (`it.masapmsa@gmail.com`) or a trusted `/admins/{uid}` record.
6. All `createdAt` / `updatedAt` timestamps must match `request.time`.

## The Dirty Dozen Malicious Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection** on `/users/{uid}`: `{ ..., "isAdmin": true }` -> Rejected by `hasOnly(...)`.
2. **Score Self-Inflation** on `/fantasyTeams/{teamId}`: `update { totalPoints: 9999 }` -> Rejected by `affectedKeys().hasOnly(...)` + `incoming().totalPoints == existing().totalPoints`.
3. **Unverified Email Admin Spoof**: `auth.token = { email: "it.masapmsa@gmail.com", email_verified: false }` -> Rejected by `isVerified()`.
4. **PII Cross-Read**: User B reading `/users/{userA}/private/account` -> Rejected by owner/admin gate.
5. **Private Competition Scraping**: Non-member running `list` on `/competitions` -> Rejected unless `isPrivate == false` or member.
6. **ID Poisoning**: Creating `/fantasyTeams/<200-char-junk-id>` -> Rejected by `isValidId()`.
7. **Forged Friend Request**: User A creating request with `fromUid: userB` -> Rejected by `incoming().fromUid == request.auth.uid`.
8. **Locked Team Tampering**: Updating `players` when `existing().isLocked == true` -> Rejected by `!existing().isLocked`.
9. **Immutable Timestamp Backdating**: Creating doc with client timestamp `createdAt != request.time` -> Rejected.
10. **Completed League Mutation**: Non-admin editing competition with `status == 'completed'` -> Rejected.
11. **Audit Log Deletion**: Admin attempting `delete` on `/adminAuditLogs/{logId}` -> Rejected by `allow update, delete: if false`.
12. **Non-Admin Demo Mode Flip**: Regular user updating `/platformConfig/global` -> Rejected by `isAdmin()`.
