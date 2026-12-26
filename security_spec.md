# StudyNest Security Specification

## 1. Data Invariants
- Every student profile, subject, timetable entry, attendance record, assignment, note, exam, study plan, focus session, flashcard, quiz attempt, and AI conversation lives inside `/users/{uid}/...` and belongs strictly to `uid`.
- No authenticated user may read, list, create, update, or delete any document belonging to another `uid`.
- Every document write requires `request.auth != null && request.auth.token.email_verified == true`.
- Every document's `ownerId` must match `request.auth.uid` on creation and remain immutable on update.
- `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on update where present.
- All document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128.
- Every string field enforces a bounded `.size()` limit, and every array field enforces a bounded `.size()` limit.
- No shadow/unexpected fields are allowed on create (`keys().hasOnly(...)`) or update (`diff().affectedKeys().hasOnly(...)`).

## 2. Adversarial Scenarios Verified ("Dirty Dozen")
1. **Cross-user profile read**: User B attempts `get /users/userA`. Rejected (`isOwner(uid)` fails).
2. **Cross-user subject list**: User B attempts `list /users/userA/subjects`. Rejected (`isOwner(uid)` fails).
3. **Unverified email write**: Signed-in user with `email_verified: false` creates a subject. Rejected.
4. **Owner spoofing on create**: User A creates `/users/userA/tasks/t1` with `ownerId: "userB"`. Rejected.
5. **Owner hijack on update**: User A updates `/users/userA/tasks/t1` changing `ownerId`. Rejected.
6. **Shadow field injection**: User A creates `/users/userA/subjects/s1` with extra `isAdmin: true`. Rejected (`hasOnly`).
7. **Shadow update injection**: User A updates `/users/userA/notes/n1` with extra `verified: true`. Rejected (`affectedKeys().hasOnly`).
8. **ID poisoning**: User A creates `/users/userA/notes/<1500-char-string>`. Rejected (`isValidId`).
9. **Oversized string DoW**: User A creates `/users/userA/notes/n1` with `content` > 40000 bytes. Rejected.
10. **Forged timestamp**: User A creates `/users/userA/focusSessions/f1` with backdated `createdAt`. Rejected (`request.time`).
11. **Invalid enum**: User A creates `/users/userA/attendance/a1` with `status: "excused"`. Rejected.
12. **Unbounded array**: User A writes `/users/userA/notes/n1` with 50 tags. Rejected (`tags.size() <= 10`).
