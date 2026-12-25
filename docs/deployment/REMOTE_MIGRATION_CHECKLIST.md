# Remote Migration Checklist — Staging (`rohiseexfybcweltctks`)

> **Strict Rule:** Execute ONLY after explicit deployment approval. Never run `db reset` on remote staging.

## Pre-Flight (Read-Only)
- [ ] Confirm linked project ID is `rohiseexfybcweltctks` (`robotika-tus-staging`):
  ```bash
  npx supabase@latest status
  ```
- [ ] Run dry-run and confirm ONLY `202612240015` and `202612240016` are proposed:
  ```bash
  npx supabase@latest db push --dry-run --remote
  ```
- [ ] Confirm fresh backup snapshot exists in Supabase Dashboard for `rohiseexfybcweltctks`.

## Execution (After Explicit Approval)
- [ ] Push pending migrations `0015` and `0016`:
  ```bash
  npx supabase@latest db push --remote
  ```
- [ ] Apply baseline seed (`supabase/seed.sql`) via Staging SQL Editor and verify zero drift exceptions.

## Post-Migration Verification (Read-Only)
- [ ] Confirm `40` public tables exist with `rowsecurity = true`.
- [ ] Confirm `trg_audit_events`, `trg_audit_attendance_records`, `trg_audit_tasks`, `trg_audit_projects`, `trg_audit_knowledge_articles` are active.
- [ ] Confirm `public.log_rms_table_mutation()` has `EXECUTE` revoked from `PUBLIC`, `anon`, `authenticated`, `service_role`.
- [ ] Provision initial staging `super_admin` via Supabase Dashboard (Auth → Users + `profiles` + `user_roles`).
- [ ] Execute `docs/deployment/POST_DEPLOYMENT_SMOKE_TEST.md`.
