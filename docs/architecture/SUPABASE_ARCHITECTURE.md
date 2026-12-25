# Supabase & Server-Side Architecture (Refined — Phase 4A.2)

**Status:** Phase 4A.2 Final Refined Blueprint (Design Only — Ready for Phase 4B)

---

## 1. Unified Backend Stack

- **Application Server:** Next.js App Router (Server Components for reads, Server Actions for mutations, Route Handlers for signed URLs, CSV exports, and rate-limited public forms).
- **Database:** Supabase PostgreSQL (**40 physical tables**, migrations in `supabase/migrations/`).
- **Authentication:** Supabase Auth (`@supabase/ssr`) with HTTP-only secure cookies.
- **File Storage:** Private buckets (`documents`, `receipts`, `letters-pdf`) + public bucket (`public-media`).

---

## 2. RLS Helper Functions Specification

All three helpers are `SECURITY DEFINER`, `STABLE`, owned by a restricted migration role, with `SET search_path = public, pg_temp`, `REVOKE ALL FROM PUBLIC`, and `GRANT EXECUTE TO authenticated`:

| Function | Exact Logic & Edge Cases |
|---|---|
| `auth_has_permission(p_key text) RETURNS boolean` | Returns `false` if `auth.uid() IS NULL`. Checks `EXISTS` across `user_roles ur JOIN role_permissions rp ... JOIN permissions p` where `ur.user_id = auth.uid()`, `ur.revoked_at IS NULL`, `p.key = p_key`, AND `(ur.period_id IS NULL OR ur.period_id = (SELECT id FROM organization_periods WHERE is_current = true))`. Handles global roles (`period_id IS NULL`, e.g. `super_admin`), period-scoped roles, multiple active roles (union), and **automatically excludes revoked and historical-period roles** without RLS recursion. |
| `auth_division_id() RETURNS uuid` | Returns `NULL` if `auth.uid() IS NULL`. Returns `division_id` from `member_periods` for `auth_member_id()` in the current active `organization_periods` (`is_current = true`), or `user_roles.division_id` for active division-scoped roles. Prevents cross-division access. |
| `auth_member_id() RETURNS uuid` | Returns `NULL` if `auth.uid() IS NULL`. Returns `members.id` where `members.profile_id = auth.uid()`. |

---

## 3. Recruitment-to-Member Transfer Workflow (Missing-Profile Handling)

`recruitment_applicants.profile_id` is nullable because public applicants register **without** a Supabase Auth account, whereas `members.profile_id` is `NOT NULL`.

1. **Public Registration:** Applicant submits `/recruitment` → `recruitment_applicants` row created (`stage = 'registered'`, `profile_id = NULL`).
2. **Evaluation & Decision:** Interview (4 questions × 1–5 = 20%), Trial Period, Exam, and Bonus Points are recorded; committee records `decision = 'accepted'`, freezing `final_score_snapshot` and `config_snapshot`.
3. **Verified Account Provisioning Gate:** Before transfer, an authorized admin triggers a server-only invite (`supabaseAdmin.auth.admin.inviteUserByEmail(applicant.email)`). When the accepted applicant verifies their email and sets a password, the Auth trigger creates `profiles` and links `recruitment_applicants.profile_id` (or an admin links an existing verified `profile_id`).
4. **Atomic Transfer:** Admin calls `rpc_transfer_applicant(p_applicant_id)`. If `profile_id IS NULL`, the RPC **fails with `P0001`** ("Applicant must complete verified account onboarding before transfer"). No unverified account is ever auto-created.

---

## 4. Transactional PostgreSQL RPCs — Unambiguous Security Specification

All 5 RPCs use `SECURITY DEFINER`, `SET search_path = public, pg_temp`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated`, and check their single required permission as statement #1 (raising `42501` on failure).

| RPC | Exact Permission | On-Behalf-Of Rule | Rows Locked (`FOR UPDATE`) | Idempotency & Rollback | Audit Log |
|---|---|---|---|---|---|
| `rpc_issue_letter(p_letter_id)` | `letters.issue` | N/A (org-level) | `letters` → `letter_sequences(year, category_code)` | If `issued_number IS NOT NULL`, returns existing number without incrementing. Any error rolls back both sequence & letter. | `letters.issued` |
| `rpc_borrow_item(p_item_id, p_qty, p_member_id, p_purpose, p_due_at)` | `inventory.borrow` (self) OR `inventory.manage` (on behalf of another member) | Caller may pass `p_member_id != auth_member_id()` **only** with `inventory.manage`. | `inventory_items` | Rejects if `quantity_available < p_qty` or `condition = 'damaged'`. Atomic stock decrement + loan insert. | `inventory.borrowed` |
| `rpc_return_item(p_loan_id, p_condition)` | `inventory.manage` | Staff records return for any borrower. | `inventory_loans` → `inventory_items` | If already `returned`, returns early without double-incrementing stock. | `inventory.returned` |
| `rpc_transfer_applicant(p_applicant_id)` | `recruitment.transfer` | Authorized committee/admin only. | `recruitment_applicants` | Fails if `decision != 'accepted'` or `profile_id IS NULL`. If `transferred_member_id IS NOT NULL`, returns existing `member_id`. Creates `members` + `member_periods` + `user_roles (anggota)` atomically. | `recruitment.transferred` |
| `rpc_activate_period(p_period_id)` | `settings.periods.manage` | `super_admin` only. | `organization_periods` (all rows) | Flips previous `is_current = true` → `false, status = 'archived'` and target → `true, status = 'active'`. **Immediately invalidates previous period-scoped `user_roles`** via `auth_has_permission()` while preserving all historical rows. | `periods.activated` |

---

## 5. Storage Security (`storage.objects` RLS)

| Bucket | Visibility | `anon` | `authenticated` SELECT | `authenticated` INSERT | `authenticated` UPDATE / DELETE |
|---|---|---|---|---|---|
| `public-media` | Public | `SELECT` only | `SELECT` | `public_content.create` / `public_content.update` | `public_content.delete` (no overwrite of unrelated paths) |
| `documents` | **Private** | **DENY ALL** | Only if caller can `SELECT` matching `files` row (which checks `documents` RLS: visibility, division, period) | `documents.create` with path `{period_id}/documents/{uuid}-{filename}` | **UPDATE DENIED** (immutable; upload new version); `DELETE` by `super_admin` or uploader of unlinked draft |
| `receipts` | **Private** | **DENY ALL** | Only if caller has `finance.read` and matching `files` row exists | `finance.create` with path `{period_id}/receipts/{uuid}-{filename}` | **UPDATE/DELETE DENIED** once linked to approved transaction |
| `letters-pdf` | **Private** | **DENY ALL** | Only if caller has `letters.read` and matching `files` row exists | `letters.create` / `letters.issue` with path `{period_id}/letters/{uuid}-{filename}` | **UPDATE/DELETE DENIED** once linked to issued letter |

- **Validation:** Server Action validates allowlisted MIME types (`application/pdf`, `image/jpeg`, `image/png`, `application/vnd.openxmlformats-officedocument.*`) and max size (10 MB) before issuing upload/download signed URLs (60-second TTL). Private files are **never** served via public URLs.

---

## 6. Narrowly-Scoped Public Form RPCs (Blocked from Direct `anon` Invocation)

To prevent attackers from bypassing Next.js rate limiting and anti-automation by calling PostgREST `/rest/v1/rpc/*` directly with the public anon key, both public-form RPCs have **`REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`**:

- `rpc_public_register_applicant(...)`: `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, explicit `public.` table qualification. Verifies target `recruitment_batches.status = 'open'`, enforces `stage = 'registered', profile_id = NULL`, input length/format checks, and `UNIQUE(batch_id, nim)` with safe generic error responses. Called **only** by the rate-limited, Zod-validated `/api/public/recruitment` Route Handler.
- `rpc_public_submit_contact(...)`: `SECURITY DEFINER`, `SET search_path = pg_catalog, public`, explicit `public.` table qualification. Inserts into `contact_inquiries` with `status = 'new'`. Called **only** by the rate-limited, Zod-validated `/api/public/contact` Route Handler.
