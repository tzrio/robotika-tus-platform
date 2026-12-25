# Phase 4F — Staging Deployment Preflight Report

**Project:** `robotika-tus-platform`  
**Linked Supabase Project Ref:** `rohiseexfybcweltctks` (`robotika-tus-staging`)  
**Runtime:** Node.js `v20.20.2`, Next.js `16.5.3`  
**Recommendation:** **CONDITIONAL GO for Staging Database Migration (`0015`–`0016` + `seed.sql`) after host dry-run; NO-GO for Hosting Deployment until hosting platform & staging domain are decided.**

## 1. Target Project Verification
- Local CLI linked ref (`supabase/.temp/project-ref`): `rohiseexfybcweltctks` (`robotika-tus-staging`).
- **Note:** Supabase CLI labels the default remote branch as `production` regardless of project name; always verify the exact project ID (`rohiseexfybcweltctks`) rather than the CLI label.

## 2. Migration History Comparison
- **Remote Staging (previously applied):** `202612240001` through `202612240014`.
- **Local Repository (`supabase/migrations/`):** `202612240001` through `202612240016`.
- **Pending for Staging:**
  1. `202612240015_rbac_pairing_and_recruitment_schedule.sql` (additive — officer-`anggota` pairing + `opens_at`/`closes_at` recruitment scheduling; non-destructive).
  2. `202612240016_rms_mutation_audit_triggers.sql` (additive — atomic `AFTER INSERT OR UPDATE OR DELETE` `audit_logs` triggers on `events`, `attendance_records`, `tasks`, `projects`, `knowledge_articles`; non-destructive).

## 3. Migration Dry-Run Result
- **Status:** **NOT RUN IN SANDBOX** (Antigravity sandbox has no outbound network access).
- **Mandatory Host Command before Approval:**
  ```bash
  npx supabase@latest db push --dry-run --remote
  ```
  Verify that ONLY `0015` and `0016` are proposed and zero drift exists.

## 4. Seed Safety (`supabase/seed.sql`)
- Uses `ON CONFLICT DO NOTHING` (idempotent) + fail-fast post-seed drift validation `DO $$`.
- Zero `DELETE`, `TRUNCATE`, or `DROP` statements.
- Zero default admin accounts or hardcoded passwords.
- Does not set unapproved `organization_settings` (`letter_number_format`, `letter_approver_position_codes`) or unapproved permissions (`documents.read_restricted`, `finance.approve`, `recruitment.decide`, `koordinator_divisi`, `pengurus`).

## 5. Hosting Readiness
- **Build / Start Commands:** `npm run build` / `npm run start` (Node `v20.20.2`, verified PASS).
- **CI:** `.github/workflows/ci.yml` present.
- **BLOCKER:** No hosting platform config (`vercel.json`, `Dockerfile`, `fly.toml`, `netlify.toml`), staging domain, `NEXT_PUBLIC_SITE_URL`, or Supabase Auth redirect/callback URLs are configured yet.

## 6. Security Findings
- **Git Secret History Scan (`git log --all -S "sb_secret_"`):** **0 matches** (zero secrets ever committed).
- **Working Tree Secret Scan:** **0 real secrets** (`.env.local` git-ignored; `.env.example` placeholder-only).
- **`service_role` Isolation:** Restricted exclusively to `/api/public/contact` and `/api/public/recruitment`.
- **RLS & Fail-Closed Guards:** Enabled on all 40 tables; restricted documents, letter approval/issuance, finance approval, and recruitment decision remain fail-closed.

## 7. Remaining Blockers
1. **Hosting Platform & Staging Domain Decision** (required before hosting deployment).
2. **Host Execution of `npx supabase@latest db push --dry-run --remote`** (required before remote migration approval).
3. **Organizational Decisions (Non-blocking for Controlled Staging, Blocking for Full Production):** `letter_number_format`, `letter_approver_position_codes`, `documents.read_restricted`, `finance.approve`, `recruitment.decide`, `koordinator_divisi`, `pengurus`.
