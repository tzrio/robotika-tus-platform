# Staging Readiness — Robotika TUS Platform

**Project:** `robotika-tus-platform`  
**Target Supabase Staging:** `robotika-tus-staging` (`rohiseexfybcweltctks`)  
**Status:** **CONDITIONAL GO (Staging Controlled Release Only)**

## 1. Verified Readiness Criteria
- **Application Quality Gate:** TypeScript (`0` errors), ESLint (`0` errors, `0` warnings), Vitest (`29` files, `106/106` PASS), Next.js 16 production build (`PASS`, `25/25` static routes, all RMS & Public CMS routes live dynamic SSR).
- **Zero Production Mock Fallback:** Automated static test (`wave7-live-integration.test.ts`) verifies `0` production pages in `src/app/portal/` or `src/app/(public)/` import legacy `features/*/repository`.
- **Database Schema & Security:** Migrations `0001`–`0016` cleanly apply on PostgreSQL 15+ (`40` physical tables, RLS enabled on all `40` tables, `7` `security_barrier` public views, atomic `audit_logs` triggers on `events`, `attendance_records`, `tasks`, `projects`, `knowledge_articles`).
- **Local E2E Verification:** Wave 8 E2E (`5/5` PASS) and Phase 4D Multi-Role E2E (`4/4` PASS) verified against Local Supabase.

## 2. Explicit Feature Flags / Blocked Workflows (Fail-Closed)
The following features remain **intentionally fail-closed / disabled** in staging until organizational approval is recorded:
1. **Letter Approval & Issuance:** Blocked until `organization_settings['letter_number_format']` (must contain `{seq}` and `{year}`) and `organization_settings['letter_approver_position_codes']` are officially confirmed.
2. **Finance Approval (`finance.approve`):** Blocked until Chairperson approves role assignment.
3. **Recruitment Decision & Transfer (`recruitment.decide`):** Blocked until Chairperson approves role assignment.
4. **Restricted Documents (`documents.read_restricted`) & File Upload:** Blocked until role assignment and Supabase Storage bucket policies are finalized.
5. **Additional Permissions for `koordinator_divisi` & `pengurus`:** Pending organizational confirmation.

## 3. Pre-Deployment Checklist
1. Confirm target Supabase project ID is `rohiseexfybcweltctks` (staging only).
2. Run `npx supabase@latest db push --dry-run --remote` and verify ONLY `0015` and `0016` are proposed.
3. Apply `0015` and `0016` with explicit approval (`npx supabase@latest db push --remote`).
4. Apply deterministic `supabase/seed.sql` to staging and verify zero drift exceptions.
5. Provision initial staging `super_admin` account via Supabase Dashboard (never via hardcoded seed credentials).
6. Execute `docs/deployment/POST_DEPLOYMENT_SMOKE_TEST.md`.
