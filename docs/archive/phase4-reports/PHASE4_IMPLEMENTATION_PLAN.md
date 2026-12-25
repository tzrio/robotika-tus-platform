# Phase 4 Implementation Plan (4B → 4C → 4D) — Reconciled (Phase 4A.1)

**Status:** Validated against the 40-table blueprint; ready to execute upon user approval and Supabase provisioning.

---

## Phase 4B — Database, Auth, RPCs & RLS Foundation (Priority 1)
1. Provision Supabase project (staging + production) and create `.env.example`.
2. Author SQL migrations (`supabase/migrations/0001_identity.sql` through `0012_storage_and_views.sql`) covering all **40 physical tables**, PG 15 `UNIQUE NULLS NOT DISTINCT` on `member_periods`, approved-transaction immutability trigger, and `public_*` read-only views.
3. Implement the 3 `SECURITY DEFINER` RLS helpers (`auth_has_permission`, `auth_division_id`, `auth_member_id`) and all 5 transactional RPCs (`rpc_issue_letter`, `rpc_borrow_item`, `rpc_return_item`, `rpc_transfer_applicant`, `rpc_activate_period`) with `SET search_path = public, pg_temp` and exact single-permission checks.
4. Enable RLS on all **40 tables** + `storage.objects` bucket policies (`documents`, `receipts`, `letters-pdf`, `public-media`) and column-level `profiles` UPDATE restrictions.
5. Install `@supabase/supabase-js` and `@supabase/ssr`; implement `src/lib/supabase/{client,server}.ts`, `src/middleware.ts`, verified applicant invite flow, and replace mock `/login` + `MockSessionProvider`.
6. **Acceptance Criteria:** Real cookie-based login/logout works; automated RLS tests verify `anon` isolation, cross-division isolation, former-period role expiry, and private storage protection; all 5 RPCs pass concurrency & idempotency tests.

## Phase 4C — Module-by-Module Backend Migration (Priority 2)
1. **Organization:** Settings, Periods (`rpc_activate_period`), Divisions, Members, Organizational Structure.
2. **Operations:** Events (`events`, `event_participants`, `event_documentation` + Public Activities unification), Attendance, Programs & Tasks (`task_submissions`).
3. **Administration:** Private Storage (`files`) + Documents, Letters (`rpc_issue_letter`, `letter_approvals`), Finance (`financial_transactions` + `budgets`), Inventory (`rpc_borrow_item`, `rpc_return_item`).
4. **Talent, Engineering & Public CMS:** Recruitment (`recruitment_batches`, `recruitment_applicants` with score snapshots + `rpc_transfer_applicant`), Projects (`project_members`, `project_milestones`), Knowledge Base (`knowledge_revisions`), Analytics, News, Achievements, and Contact (`contact_inquiries`).
5. **Acceptance Criteria:** All 15 RMS modules + all Public Website pages read/write PostgreSQL; `src/data/mock/*` stores removed from runtime paths.

## Phase 4D — Security Hardening, E2E & Handover (Priority 3)
1. Playwright E2E suite against staging Supabase covering login, RBAC enforcement, letter issuance, inventory borrow/return, and recruitment transfer.
2. Rate limiting on `/login`, `/recruitment`, and `/contact`; security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`) in `next.config.ts`.
3. Handover documentation: `docs/DEPLOYMENT.md`, `docs/SECURITY.md`, `docs/USER_GUIDE.md`.
