# RBAC Design

## 1. Core principle: roles ≠ positions

| Concept                     | What it is                                                                        | Where stored                 | Changes                   |
| --------------------------- | --------------------------------------------------------------------------------- | ---------------------------- | ------------------------- |
| **Account role**            | What the account may _do_ in the system                                           | `user_roles`                 | Granted/revoked by admins |
| **Organizational position** | The title a person holds _in a period_ (Ketua, Sekretaris, Koordinator Software…) | `member_periods.position_id` | Per management period     |

A user can have the `anggota` role and hold the _position_ of Ketua in 2027. Permissions are computed
from **roles** (plus a controlled mapping from a position to a role, applied by an administrator at
period start). Historical positions are retained, but only the **current** period's mapping grants access.

> Convenience: `positions.default_role_id` lets Super Admin "apply structure" to grant the matching
> role to people holding positions in the active period. Revocation happens when the period ends.

## 2. Roles

| #   | Role                 | Scope                                                                             |
| --- | -------------------- | --------------------------------------------------------------------------------- |
| 1   | `super_admin`        | System administration, all modules, settings, audit logs                          |
| 2   | `ketua`              | Organization-wide read; approvals; analytics; finance overview                    |
| 3   | `wakil_ketua`        | Organization-wide read; program & coordination oversight                          |
| 4   | `sekretaris`         | Documents, letters, records; member directory read                                |
| 5   | `bendahara`          | Finance full; inventory read; budgets                                             |
| 6   | `koordinator_divisi` | **Division-scoped**: members, tasks, attendance, programs of own division         |
| 7   | `pengurus`           | Management member: events/tasks participation; limited writes                     |
| 8   | `anggota`            | Own profile, events, tasks, attendance, knowledge, division info                  |
| 9   | `applicant`          | Own recruitment data only                                                         |
| 10  | `public_visitor`     | Unauthenticated: published public content, recruitment registration, contact form |

## 3. Permission keys (`module.action`)

Actions: `read`, `create`, `update`, `delete`, `approve`, plus special keys.
Modules: `members, divisions, structure, events, attendance, tasks, documents, letters, finance, inventory, recruitment, projects, knowledge, analytics, settings, audit, public_content`.
Scope qualifiers are not part of the key; scope (`own`, `division`, `all`) is resolved in the policy/service layer.

## 4. Initial matrix (R = read, W = create/update, A = approve, D = delete, own/div = scoped)

| Module         | Super Admin | Ketua | Wakil | Sekretaris | Bendahara | Koord. Divisi | Pengurus | Anggota        | Applicant |
| -------------- | ----------- | ----- | ----- | ---------- | --------- | ------------- | -------- | -------------- | --------- |
| Members        | RWAD        | R     | R     | R          | –         | R/W div       | R        | R basic        | –         |
| Divisions      | RWAD        | R     | R     | R          | R         | R, W own div  | R        | R              | R public  |
| Structure      | RWAD        | R     | R     | R          | R         | R             | R        | R              | –         |
| Events         | RWAD        | RA    | RW    | RW         | R         | RW div        | RW       | R              | R invited |
| Attendance     | RWAD        | R     | R     | R          | –         | RW div        | RW       | R own          | R own     |
| Tasks/Programs | RWAD        | RA    | RW    | R          | R         | RW div        | RW own   | R/W own        | –         |
| Documents      | RWAD        | RA    | R     | RW         | R         | R             | R        | R (visibility) | –         |
| Letters        | RWAD        | RA    | R     | RW         | R         | R             | –        | –              | –         |
| Finance        | RWAD        | R     | R     | –          | RWA       | R div budget  | –        | –              | –         |
| Inventory      | RWAD        | R     | R     | R          | R         | RW div        | R/borrow | R/borrow       | –         |
| Recruitment    | RWAD        | R     | R     | R          | –         | RW div        | R        | –              | R/W own   |
| Projects       | RWAD        | R     | R     | R          | –         | RW div        | RW       | R              | –         |
| Knowledge      | RWAD        | RW    | RW    | RW         | R         | RW            | R        | R              | –         |
| Analytics      | RWAD        | R     | R     | R doc      | R fin     | R div         | –        | –              | –         |
| Settings/Audit | RWAD        | –     | –     | –          | –         | –             | –        | –              | –         |

_This matrix is the **starting proposal**; it must be confirmed by Robotika TUS leadership before Phase 4 seeding._

## 5. Enforcement layers

1. **Database (authoritative):** RLS policies using `has_permission()` and scope helpers. Default deny.
2. **Server (Next.js):** each server action / route handler calls `requirePermission('module.action')`
   then validates input with Zod, then queries as the user (not service-role) unless a justified admin job.
3. **Middleware:** coarse redirect (`/portal/**` requires session). Not a security boundary on its own.
4. **UI:** navigation/actions hidden or disabled via `can(permission)` — convenience only.

## 6. Frontend simulation (current phase)

- `src/lib/rbac/permissions.ts` defines permission keys and the role→permission map (same shape later seeded in DB).
- `src/lib/auth/mock-session.ts` simulates a session and role switching. **Mock only; zero security.**
- The UI shows a persistent "Simulated role" indicator in the portal header while mock auth is active.

## 7. Sensitive-flow rules

- Letter approvals/signatures: only the authenticated approver can create a `letter_approvals` row; no seeded fake approvals in production seed.
- Finance: approved transactions are immutable; corrections are new entries; every change audited.
- Recruitment: an applicant can read only their own record; scores of other applicants are never exposed.
  Applicants gain member roles **only** after the final decision is recorded by an authorised user.
- Role grants/revocations are audited.
