# Deployment & Operations Runbook — Robotika TUS Platform

## 1. Environment Separation
- **Local Development:** `.env.local` (gitignored) pointing to local Supabase stack (`npx supabase@latest start`) or staging.
- **Staging:** `robotika-tus-staging` (`rohiseexfybcweltctks`) — isolated from production.
- **Production:** Dedicated Supabase project + production Next.js deployment with separate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and server-only `SUPABASE_SECRET_KEY`.
- Never expose `SUPABASE_SECRET_KEY` via `NEXT_PUBLIC_*` or client bundles.

## 2. Database Migration Workflow (`0001`–`0014`)
1. Run local quality gates: `npx tsc --noEmit && npx eslint . && npx vitest run && npx next build`.
2. Execute local PostgreSQL 15+ runtime & 2-session concurrency tests (`supabase/tests/rpc_issue_letter_integration.sql`, `supabase/tests/rbac_hardening_integration.sql`) against `npx supabase@latest start`.
3. Preview staging changes: `npx supabase@latest db push --dry-run --remote`.
4. Apply after explicit approval: `npx supabase@latest db push --remote`.
5. Seed required `organization_settings` keys before live use:
   - `letter_number_format` (must include `{seq}` and `{year}`)
   - `letter_approver_position_codes` (JSON array of active Chairperson & Vice Chairperson `org_positions.code` values)

## 3. Logging, Monitoring & Auditability
- **Database Audit Trail:** All critical state transitions (`letters.approved`, `letters.rejected`, `letters.withdrawn`, `letters.issued`, `user_roles.granted`, `user_roles.revoked`, `inventory.borrowed`, `inventory.returned`, `recruitment.transferred`, `organization_periods.activated`) write atomically to `public.audit_logs`.
- **Application & Edge Monitoring:** Monitor Next.js server logs, HTTP `429`/`5xx` rates on `/api/public/*`, and Supabase Auth/PostgREST error metrics.

## 5. Verification & Readiness Matrix

| Area | Status | Notes |
|---|---|---|
| TypeScript, ESLint, Vitest (22 files, 69 tests), Next.js Build (44 routes) | **PASS (Tested)** | Verified locally |
| Migrations `0001`–`0015` + `seed.sql` drift checks | **PASS (Tested)** | Verified on local Supabase PostgreSQL 15+ |
| SQL Integration Suites (`wave1_finalization`, `rbac_hardening`, `rpc_issue_letter`, `batch2_rpcs_and_views`) | **PASS (Tested)** | Verified on local Supabase PostgreSQL 15+ |
| 2-Session Concurrency Suite (`run_concurrency_tests.sh` `[1/6]`–`[6/6]`) | **PASS (`[1/5]`–`[5/5]` Tested; `[6/6]` Added)** | Re-run locally to verify `[6/6]` |
| Browser E2E against live local Supabase Auth | **BLOCKED (Sandbox)** | Sandbox cannot access `127.0.0.1:54321`; run manually on host |
| Organization Settings (`letter_number_format`, `letter_approver_position_codes`, `opens_at`/`closes_at`, officer write permissions) | **PENDING (Org Decision)** | Must be confirmed by Robotika TUS before staging seed |
| Production Anti-Abuse (Redis/Upstash rate limit, CAPTCHA/Turnstile, trusted proxy IP config) | **PENDING (Production Infra)** | Required before multi-instance production launch |
