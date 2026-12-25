# Final RBAC Matrix & Complete 40-Table RLS Strategy (Reconciled — Phase 4A.1)

**Status:** Phase 4A.1 Validated Blueprint (Proposed permission matrix requires organizational confirmation before Phase 4B seeding)

---

## 1. Core Authorization Principles

1. **Account Role ≠ Organizational Position:** Holding a row in `org_positions` / `member_periods` does **not** automatically grant system privileges. Privileges derive exclusively from `user_roles` → `role_permissions`.
2. **Self-escalation forbidden:** No user may `INSERT`/`UPDATE`/`DELETE` `user_roles`. Only `super_admin` manages role assignments, and every mutation is logged in `audit_logs`.
3. **Default deny:** Every one of the **40 physical tables** has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`.
4. **Non-recursive RLS:** All policies call `SECURITY DEFINER` helpers (`auth_has_permission`, `auth_division_id`, `auth_member_id`) with fixed `SET search_path = public, pg_temp` so policies never trigger infinite recursion on `user_roles` or `members`.

---

## 2. Permission Matrix (Proposed — Confirm Before Phase 4B)

Legend: `R` Read · `W` Create/Update · `A` Approve · `D` Delete · `div` Own division · `own` Own records

| Resource / Module | Super Admin | Ketua | Wakil Ketua | Sekretaris | Bendahara | Koord. Divisi | Pengurus | Anggota | Applicant | Public |
|---|---|---|---|---|---|---|---|---|---|---|
| Members | RWAD | R | R | R | – | RW (div) | R | R (basic) | – | – |
| Divisions | RWAD | R | R | R | R | R, W (div) | R | R | R (pub) | R (pub) |
| Structure | RWAD | R | R | R | R | R | R | R | – | R (overview) |
| Events | RWAD | RA | RW | RW | R | RW (div) | RW | R | R (invited) | R (`is_public`) |
| Attendance | RWAD | R | R | R | – | RW (div) | RW | R (own) | R (own) | – |
| Programs & Tasks | RWAD | RA | RW | R | R | RW (div) | RW (own) | R, W (submit own) | – | – |
| Documents | RWAD | RA | R | RW | R | R | R | R (visibility) | – | R (`public`) |
| Letters | RWAD | RA | R | RW | R | R | – | – | – | – |
| Finance & Budgets | RWAD | R | R | – | RWA | R (div budget) | – | – | – | – |
| Inventory | RWAD | R | R | R | R | RW (div) | R / borrow | R / borrow | – | – |
| Recruitment | RWAD | R | R | R | – | RW (div) | R | – | R/W (own) | `INSERT` (reg) |
| Projects | RWAD | R | R | R | – | RW (div) | RW | R | – | – |
| Knowledge Base | RWAD | RW | RW | RW | R | RW | R | R | – | R (`published` pub) |
| Analytics | RWAD | R | R | R (admin) | R (fin) | R (div) | – | – | – | – |
| Settings & Audit | RWAD | – | – | – | – | – | – | – | – | – |

---

## 3. Complete RLS Coverage Matrix (All 40 Physical Tables)

| # | Table | Class | SELECT | INSERT | UPDATE | DELETE | Scope / Period Rule |
|---|---|---|---|---|---|---|---|
| 1 | `profiles` | Private | Self OR `members.read` | Auth trigger only | Self (profile fields only) OR `super_admin` | `super_admin` | Period-independent |
| 2 | `roles` | Private | Authenticated (`dashboard.read`) | `super_admin` | `super_admin` | `super_admin` | Global lookup |
| 3 | `permissions` | Private | Authenticated (`dashboard.read`) | `super_admin` | `super_admin` | `super_admin` | Global lookup |
| 4 | `role_permissions` | Private | Authenticated (`dashboard.read`) | `super_admin` | `super_admin` | `super_admin` | Global lookup |
| 5 | `user_roles` | Private | Self OR `super_admin` | `super_admin` | `super_admin` | `super_admin` | Never self-modifiable |
| 6 | `organization_periods` | Hybrid | Public (name/status) | `settings.update` | `rpc_activate_period` / `settings.update` | **DENY** (archive only) | Historical preserved |
| 7 | `divisions` | Hybrid | Public (`is_active = true`) OR `divisions.read` | `divisions.create` | `divisions.update` (Koord: own div) | `super_admin` | Configurable |
| 8 | `members` | Private | Self OR `members.read` | `members.create` / `rpc_transfer_applicant` | `members.update` (Koord: own div) | **DENY** (soft-status) | Period-independent |
| 9 | `org_positions` | Hybrid | Public (current period overview) OR `structure.read` | `structure.create` | `structure.update` | `structure.delete` (no children) | Period-scoped |
| 10 | `member_periods` | Private | Self OR `members.read` | `members.create` / `rpc_transfer_applicant` | `members.update` (current period only) | **DENY** | Historical read-only |
| 11 | `organization_settings` | Hybrid | Public (safe keys via view) OR `settings.read` | `settings.update` | `settings.update` | `super_admin` | Global config |
| 12 | `events` | Hybrid | (`is_public = true AND status != 'draft'`) OR `events.read` | `events.create` | `events.update` (Koord: own div) | `events.delete` | Period-scoped |
| 13 | `event_participants` | Private | Self OR `events.read` | `events.update` | `events.update` | `events.update` | Follows parent event |
| 14 | `event_documentation` | Hybrid | Parent event readable | `events.update` | `events.update` | `events.update` | Follows parent event |
| 15 | `attendance_records` | Private | Self (`member_id = auth_member_id()`) OR `attendance.read` | `attendance.create` (Koord: own div) | `attendance.update` (Koord: own div) | `super_admin` | Current period writes |
| 16 | `programs` | Private | `tasks.read` | `tasks.create` (Koord: own div) | `tasks.update` (Koord: own div) | `tasks.delete` | Period-scoped |
| 17 | `tasks` | Private | Assignee OR `tasks.read` | `tasks.create` (Koord: own div) | `tasks.update` OR assignee status→`submitted` | `tasks.delete` | Follows program |
| 18 | `task_submissions` | Private | Submitter OR `tasks.read` | Assignee (`tasks.submit`) | Reviewer (`tasks.approve`) | **DENY** (history) | Append-only history |
| 19 | `files` | Private | Uploader OR parent entity readable | Authenticated (`files.upload`) | **DENY** (immutable) | `super_admin` | Linked to private buckets |
| 20 | `documents` | Hybrid | `visibility = 'public'` OR (`members` & auth) OR (`division` & `auth_division_id()`) OR `documents.read` | `documents.create` | Owner OR `documents.update` | `documents.delete` | Period-scoped |
| 21 | `letter_categories` | Private | `letters.read` | `settings.update` | `settings.update` | **DENY** | 6 seeded categories |
| 22 | `letter_sequences` | Private | `letters.read` | **DENY** (RPC only) | **DENY** (`rpc_issue_letter` only) | **DENY** | Annual reset, RPC-locked |
| 23 | `letters` | Private | `letters.read` | `letters.create` | `letters.update` (draft/pending only; issued→`void`/`archived`) | Drafts only (`letters.delete`) | Period-scoped |
| 24 | `letter_approvals` | Private | `letters.read` | `letters.approve` (`approver_id = auth.uid()`) | **DENY** (immutable) | **DENY** | Authentic approval trail |
| 25 | `budgets` | Private | `finance.read` OR (Koord & own div) | `finance.create` | `finance.update` | `super_admin` | Period-scoped |
| 26 | `financial_transactions` | Private | `finance.read` | `finance.create` | `finance.update` (`status = 'pending'` only) | **DENY** (use reversal) | Approved immutable |
| 27 | `inventory_items` | Private | `inventory.read` | `inventory.create` | `inventory.update` (stock via RPC) | `super_admin` | Global lab stock |
| 28 | `inventory_loans` | Private | Borrower OR `inventory.read` | **DENY** (`rpc_borrow_item` only) | **DENY** (`rpc_return_item` only) | **DENY** | Atomic RPC only |
| 29 | `recruitment_batches` | Hybrid | Public (status/name) OR `recruitment.read` | `recruitment.create` | `recruitment.update` | `super_admin` | Period-scoped |
| 30 | `recruitment_applicants` | Hybrid | Own (`profile_id = auth.uid()`) OR `recruitment.read` (Koord: preferred div) | Public `INSERT` **only** if batch `status = 'open'` (restricted columns) | `recruitment.update` (never self-edit scores/decision) | `super_admin` | Transfer via RPC only |
| 31 | `projects` | Private | `projects.read` | `projects.create` | Leader OR `projects.update` | `projects.delete` | Period-scoped |
| 32 | `project_members` | Private | `projects.read` | Project leader OR `projects.update` | Project leader OR `projects.update` | Project leader OR `projects.update` | Follows parent project |
| 33 | `project_milestones` | Private | `projects.read` | Project leader OR `projects.update` | Project leader OR `projects.update` | Project leader OR `projects.update` | Follows parent project |
| 34 | `knowledge_articles` | Hybrid | (`status = 'published'` & public-flagged) OR `knowledge.read` | `knowledge.create` | Author OR `knowledge.update` | `knowledge.delete` | Cross-period |
| 35 | `knowledge_revisions` | Private | Parent article readable | `knowledge.update` (auto-append on edit) | **DENY** (immutable) | **DENY** | Append-only history |
| 36 | `news_articles` | Hybrid | `status = 'published'` (public) OR `public_content.read` | `public_content.create` | `public_content.update` | `public_content.delete` | Public CMS |
| 37 | `achievements` | Hybrid | `status = 'published'` (public) OR `public_content.read` | `public_content.create` | `public_content.update` | `public_content.delete` | Public CMS |
| 38 | `contact_inquiries` | Hybrid | `public_content.read` OR `settings.read` | Public `INSERT` (rate-limited) | `public_content.update` | `super_admin` | Public contact form |
| 39 | `notifications` | Private | Own (`user_id = auth.uid()`) | System / Server Action only | Own (`read_at` only) | Own OR `super_admin` | User-private |
| 40 | `audit_logs` | Private | `audit.read` (`super_admin` only) | System trigger / RPC only | **DENY ALL** | **DENY ALL** | Append-only |

---

## 4. SQL Privileges: `anon` vs. `authenticated` vs. Server-Only (Phase 4A.2)

- **`anon` (Public Visitors):**
  - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;`
  - Public read access is granted **exclusively via dedicated read-only views** (`GRANT SELECT ON public_divisions, public_events, public_news, public_achievements, public_structure_current, public_recruitment_status, public_org_info TO anon, authenticated`), created `WITH (security_barrier = true)` and owned by the migration role (`security_invoker = false`) with strict column projection and `WHERE status = 'published'` filters so `anon` never queries base tables directly.
  - Public write paths (`/recruitment` registration and `/contact` inquiry) are handled by rate-limited, anti-automation-protected, Zod-validated Next.js Route Handlers calling narrowly-scoped `SECURITY DEFINER` RPCs (`rpc_public_register_applicant`, `rpc_public_submit_contact`) whose `EXECUTE` privilege is **revoked from `PUBLIC`, `anon`, and `authenticated`** and granted **only to `service_role`** — preventing direct PostgREST RPC bypass while avoiding raw table writes.
  - **RPC Permission Keys:** `letters.issue`, `inventory.borrow`, `inventory.manage`, `recruitment.transfer`, and `settings.periods.manage` are seeded in `permissions` and mapped to their respective roles in Phase 4B.
- **`authenticated` (Signed-in Users):**
  - Granted `SELECT/INSERT/UPDATE/DELETE` only where an explicit RLS policy applies.
  - **Column-level restrictions on `profiles`:** `REVOKE UPDATE ON profiles FROM authenticated; GRANT UPDATE (full_name, phone, study_program, avatar_path) ON profiles TO authenticated;` — prevents self-editing `email`, `nim`, or `is_active`.
  - **Former period roles:** `auth_has_permission()` requires `ur.revoked_at IS NULL AND (ur.period_id IS NULL OR ur.period_id = (SELECT id FROM organization_periods WHERE is_current = true))`, ensuring historical period roles never grant current period privileges.
- **Server-Only (`service_role`):**
  - Strictly limited to Auth invite provisioning (`auth.admin.inviteUserByEmail`), initial `super_admin` seed, and automated backups. Never used for standard user CRUD.
