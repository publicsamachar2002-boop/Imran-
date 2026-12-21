# Maidaan Live — Security Specification & Dirty Dozen Tests

## 1. Data Invariants
1. Every `/matches/{matchId}` document must have an immutable `ownerId` matching the authenticated creator's UID and verified email on creation.
2. No PII (email, phone, address) is stored in any public match, player, or ball document.
3. All document IDs (`matchId`, `playerId`, `ballId`) must match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters.
4. All string fields enforce explicit `size()` boundaries and numeric cricket stats enforce realistic non-negative bounds (`runs <= 2000`, `wickets <= 20`, `totalOvers` in `1..50`).
5. Subcollection writes (`/players/{playerId}` and `/balls/{ballId}`) validate parent match ownership via `get(/databases/$(database)/documents/matches/$(matchId)).data.ownerId == request.auth.uid` (Master Gate).
6. Archived matches (`status == 'archived'`) are terminally locked against all further updates.
7. Completed matches (`status == 'completed'`) block score/info edits unless explicitly reopened back to `live` via the dedicated reopen action (`status`, `resultText`, `updatedAt`).
8. All timestamps (`createdAt`, `updatedAt`) strictly match `request.time`.
9. `recentBalls` arrays inside innings summaries are strictly bounded to `<= 18` items.
10. Public `list` queries on `/matches` strictly enforce `resource.data.isPublic == true || (isSignedIn() && resource.data.ownerId == request.auth.uid)`.

## 2. Dirty Dozen Malicious Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoof on Create**: Creating `/matches/m1` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"`.
2. **Unverified Email Write**: Creating a match with `request.auth.token.email_verified == false`.
3. **Shadow Ghost Field**: Updating `/matches/m1` with an extra unlisted key `{ isVerified: true, updatedAt: request.time }`.
4. **Immutable Field Overwrite**: Updating `/matches/m1` to change `ownerId` or `createdAt`.
5. **Client-Spoofed Timestamp**: Creating `/matches/m1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
6. **ID Poisoning**: Creating `/matches/<200-char-invalid-id>` with spaces/slashes.
7. **Value Poisoning on Score**: Updating `innings1.runs` to `-50` or `"hacked"` or `99999`.
8. **Unbounded Array Flood**: Setting `innings1.recentBalls` to an array of 50 strings.
9. **Cross-Tenant Player Hijack**: Attacker creating `/matches/victimMatch/players/p1` with `ownerId: attackerUid`.
10. **Orphan Ball Write**: Creating `/matches/nonExistentMatch/balls/b1` where parent match does not exist.
11. **Terminal State Mutation**: Modifying `teamAName` or `innings1` on an `archived` match.
12. **Private Match Scraping**: Listing or reading `/matches` where `isPublic == false` as a non-owner or signed-out user.
