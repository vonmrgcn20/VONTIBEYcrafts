# Pinpress Security Specification

## 1. Data Invariants

1. **Identity Integrity**: Every `UserProfile` document is keyed by `request.auth.uid`, and every `Submission`, `Vote`, and `Comment` must carry an `authorId` / `voterId` matching `request.auth.uid` on creation. No email or phone PII is stored in Firestore.
2. **Verified Users Only for Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `authorId`, `submissionId`, and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Atomic Vote Sync**: A user can hold at most one `votes/{voterId}` document per submission, keyed by their UID. Incrementing or decrementing `voteCount` requires an atomic batch creating or deleting the matching `votes/{uid}` document (`±1` only).
5. **Atomic Comment Sync**: Creating or deleting a comment must occur in an atomic batch that updates `commentCount` by `±1` and records the affected `lastCommentId` verified via `exists` / `existsAfter`.
6. **Public Gallery Gate**: `submissions` list queries enforce `resource.data.visibility == 'public'` (or ownership/admin). Comments list queries verify the parent submission is public.
7. **Admin-Only Production Status**: New submissions always start with `status == 'open'`, `voteCount == 0`, `commentCount == 0`, and `lastCommentId == ''`. Only the verified studio admin (`jesummargacinio@gmail.com`) can change `status` to `in_review` or `selected`.

## 2. Dirty Dozen Payloads (Expected: `PERMISSION_DENIED`)

1. Unauthenticated create on `/submissions/sub1`.
2. Unverified email (`email_verified: false`) create on `/submissions/sub1`.
3. Identity spoofing: user `alice` creates `/submissions/sub1` with `authorId: "bob"`.
4. Status shortcutting: user `alice` creates `/submissions/sub1` with `status: "selected"`.
5. Vote inflation on create: user `alice` creates `/submissions/sub1` with `voteCount: 999`.
6. Shadow field injection: user `alice` creates `/submissions/sub1` with extra key `featured: true`.
7. Vote inflation on update: user `alice` updates `voteCount` by `+10` without creating `/votes/alice`.
8. Comment count spoofing: user `alice` updates `commentCount` without creating a new comment doc in the batch.
9. ID poisoning: creating `/submissions/<150-char-invalid-id>` or special chars.
10. Oversized image/payload: submitting `imageUrl` > 160,000 chars or `title` > 80 chars or invalid scheme `javascript:alert(1)`.
11. Cross-user deletion: user `bob` tries to delete `alice`'s comment or submission.
12. PII scraping / profile leak: user `bob` tries to `get` or `list` `/users/alice`.
