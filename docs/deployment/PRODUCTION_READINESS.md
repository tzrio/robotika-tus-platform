# Production Readiness Guide — Robotika TUS Platform

> **Rule:** Never point Production Vercel to Staging Supabase credentials (`rohiseexfybcweltctks`). Always provision a dedicated Production Supabase project.

## 1. Production Supabase Project Setup
1. Create a new Supabase project (`robotika-tus-production`).
2. Apply migrations `0001` through `0017` via `npx supabase@latest db push --remote` (after `--dry-run --remote` verification).
3. Apply `supabase/seed.sql` and verify zero drift exceptions.
4. Provision initial `super_admin` via Supabase Dashboard (Auth → Users + `profiles` + `user_roles`).
5. Configure **Authentication → URL Configuration** (`Site URL` and `Redirect URLs`) to the official production HTTPS domain.

## 2. Supabase Storage Setup (Private Buckets)
1. Create private bucket `rms-documents` (**Public: OFF**).
2. Configure Storage RLS policies:
   - Restricted documents (`visibility = 'restricted'`): `SELECT` allowed **only** for `auth_has_permission('documents.read_restricted')` (Chairperson & Vice Chairperson).
   - Standard documents: `SELECT` allowed per `documents_select` RLS policy.
   - Server-side validation enforces `document_upload_config` (`jpg`, `jpeg`, `png`, `pdf`, `ppt`, max `100 MB`; confirm with leadership whether `.pptx` should be enabled before setting `pptxAllowed: true`).

## 3. Distributed Rate Limiter (Upstash Redis)
- `src/lib/security/rate-limit.ts` implements `checkDistributedRateLimit()` using Upstash Redis REST pipeline (`INCR` + `EXPIRE NX`), with automatic fail-safe fallback to in-memory sliding window if unconfigured.
- Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as **Sensitive** server-only environment variables in Vercel Production.

## 4. Backup & Rollback
- Enable daily automated backups / PITR in Supabase Production before go-live.
- Follow `docs/deployment/ROLLBACK_PLAN.md` for surgical trigger/application rollback (never run `db reset` on staging or production).
