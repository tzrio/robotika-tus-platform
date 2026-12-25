# Phase 4B.4.2 — Backend Integration Preparation

**Date:** 2026-12-24  
**Project:** `/home/ros2class/robotika-tus-platform`  
**Staging Target:** `robotika-tus-staging` (`rohiseexfybcweltctks`)  
**Mode:** Architecture & migration preparation only (0 remote mutations, 0 mock stores removed, 0 UI rewrites, 0 Git commits)

---

## 1. Current Architecture Assessment

- **Database (Staging):** 40 physical PostgreSQL tables deployed (Migrations `0001..0008`), 40/40 RLS enabled, 128 RLS policies live, 0 `anon` base-table grants, `profiles` column-level `UPDATE` verified (`avatar_path, full_name, phone, study_program`), 3 `SECURITY DEFINER` RLS helpers live.
- **Application (Local):** Next.js 16.5.3 App Router with 15 RMS modules + 12 Public Website routes running on **21 `localStorage` mock stores** (`rms-stores.ts`, `admin-stores.ts`, `phase3-stores.ts`) and `MockSessionProvider`. Supabase SDK (`@supabase/supabase-js`, `@supabase/ssr`, `server-only`) is installed and verified (`BUNDLE_CLEAN`, `auth_endpoint_reachable`).
- **Remaining Database Objects (Planned Migration 09):** Function privilege remediation (`REVOKE ... FROM PUBLIC, anon`), `letters_approve` policy (V-01), 5 internal transactional RPCs, 2 server-gated public RPCs, 7 `WITH (security_barrier = true)` `public_*` views, and baseline RBAC/lookup seed.

---

## 2. Phase A — Function Privilege Remediation Plan (For Migration 09)

Due to Supabase's `pg_default_acl` granting `EXECUTE` to `anon` on new `public` functions:
1. **Explicitly revoke `anon` from all existing project functions:**
   - `REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;`
   - `REVOKE ALL ON FUNCTION public.prevent_approved_tx_mutation() FROM PUBLIC, anon, authenticated;`
   - `REVOKE ALL ON FUNCTION public.protect_issued_letter_fields() FROM PUBLIC, anon, authenticated;`
   - `REVOKE ALL ON FUNCTION public.auth_member_id() FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;`
   - `REVOKE ALL ON FUNCTION public.auth_division_id() FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;`
   - `REVOKE ALL ON FUNCTION public.auth_has_permission(text) FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;`
2. **Apply strict grant discipline to all new Migration 09 RPCs:**
   - 5 internal transactional RPCs (`rpc_issue_letter`, `rpc_borrow_item`, `rpc_return_item`, `rpc_transfer_applicant`, `rpc_activate_period`): `REVOKE ALL ... FROM PUBLIC, anon; GRANT EXECUTE TO authenticated;`
   - 2 public-form RPCs (`rpc_public_register_applicant`, `rpc_public_submit_contact`): `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role;`
3. **Trigger safety:** PostgreSQL fires triggers without requiring caller `EXECUTE` privilege, so revoking `EXECUTE` from `PUBLIC, anon, authenticated` on trigger functions never breaks `UPDATE`/`DELETE` triggers.

---

## 3. Phase B — Authentication Architecture (MockSessionProvider → Supabase Auth)

1. **Middleware (`src/middleware.ts`):** Uses `@supabase/ssr` `createServerClient` to refresh HTTP-only session cookies and redirect unauthenticated `/portal/**` requests to `/login`.
2. **Server-Side Session & Permission Guard (`src/lib/auth/server-session.ts`):**
   - Calls `supabase.auth.getUser()` (never trusts `getSession()` alone on the server).
   - Resolves active `profiles`, current `organization_periods`, `user_roles` → `permissions`, and `member_periods` on the server.
   - Exposes `requireAuth()` and `requirePermission(key)` for every Server Component and Server Action.
3. **UI Transition Without Rewrite:**
   - Introduce a unified `SessionContext` provider fed by the Server Layout (`src/app/portal/layout.tsx`) with `{ user, profile, role, permissions, period, periods }`.
   - Keep `NEXT_PUBLIC_DATA_MODE=mock | supabase` feature flag during Phase 4C so mock mode remains intact until each module is cut over and verified, then remove `MockSessionProvider` completely before production.

---

## 4. Phase C — Data Access Architecture & 21-Store-to-40-Table Mapping

Every feature module adopts:
- `src/features/<module>/schemas.ts` (existing Zod schemas — reused verbatim on server!)
- `src/features/<module>/service.ts` (existing pure business logic — reused verbatim!)
- `src/features/<module>/actions.ts` (`"use server"` Server Actions: `requirePermission` → Zod `.parse()` → `createSupabaseServerClient()` → `revalidatePath`)
- `src/features/<module>/repository.ts` (server-side read queries using `createSupabaseServerClient()`)

| Mock Store (21 total) | Target PostgreSQL Table(s) / RPC(s) |
|---|---|
| `periodsStore` | `organization_periods`, `rpc_activate_period` |
| `orgSettingsStore`, `configHistoryStore` | `organization_settings`, `audit_logs` |
| `divisionsStore` | `divisions` |
| `membersStore` | `profiles`, `members`, `member_periods`, `user_roles` |
| `structureStore` | `org_positions`, `member_periods` |
| `eventsStore` | `events`, `event_participants`, `event_documentation` |
| `attendanceStore` | `attendance_records` |
| `programsStore`, `tasksStore` | `programs`, `tasks`, `task_submissions` |
| `documentsStore` | `documents`, `files` (+ private Storage in 4B.5) |
| `lettersStore`, `letterSequencesStore` | `letters`, `letter_categories`, `letter_sequences`, `letter_approvals`, `rpc_issue_letter` |
| `transactionsStore`, `budgetsStore` | `financial_transactions`, `budgets` |
| `inventoryItemsStore`, `inventoryLoansStore` | `inventory_items`, `inventory_loans`, `rpc_borrow_item`, `rpc_return_item` |
| `applicantsStore`, `recruitmentConfigStore` | `recruitment_batches`, `recruitment_applicants`, `rpc_transfer_applicant`, `rpc_public_register_applicant` |
| `projectsStore` | `projects`, `project_members`, `project_milestones` |
| `knowledgeStore` | `knowledge_articles`, `knowledge_revisions` |
| Public mocks (`public.ts`) | `public_divisions`, `public_events`, `public_news`, `public_achievements`, `public_structure_current`, `public_recruitment_status`, `public_org_info`, `rpc_public_submit_contact` |

---

## 5. Phase D — Incremental Module Migration & Rollback Strategy

1. **Wave 1 (Foundation — Phase 4B.4.3 + 4B.5):** Deploy Migration 09 (function privilege cleanup, RPCs, `public_*` views, `letters_approve`, baseline seed) + Storage buckets/policies + Auth middleware & `/login`.
2. **Wave 2 (Core Org — Phase 4C.1):** Settings, Periods, Divisions, Members, Structure.
3. **Wave 3 (Operations — Phase 4C.2):** Events, Attendance, Programs & Tasks.
4. **Wave 4 (Admin & Talent — Phase 4C.3):** Documents (Private Storage), Letters (`rpc_issue_letter`), Finance, Inventory (`rpc_borrow_item`/`rpc_return_item`), Recruitment (`rpc_transfer_applicant`).
5. **Wave 5 (Engineering, Analytics & Public Site — Phase 4C.4):** Projects, Knowledge Base, Analytics, Public Website views & forms.
6. **Testing & Rollback per Wave:** Every wave requires `tsc`, `eslint`, Vitest unit tests, Playwright E2E against staging, and RLS negative tests. Rollback is instant per module via `NEXT_PUBLIC_DATA_MODE=mock` while `localStorage` stores remain preserved until Wave 5 sign-off.

*(Stopped here as instructed. Awaiting explicit approval to proceed to Migration 09 / Phase 4B.4.3.)*
