# Vercel Deployment Checklist — Controlled Staging Release

## Phase 1 — Repository & Database Prerequisites
- [ ] Run `npx supabase@latest db push --dry-run --remote` on host terminal and confirm ONLY `0015` and `0016` are pending on `rohiseexfybcweltctks`.
- [ ] Push `0015` and `0016` to staging (`npx supabase@latest db push --remote`) after explicit approval.
- [ ] Apply `supabase/seed.sql` to staging and verify zero drift exceptions.
- [ ] Connect local Git repository to GitHub (`git remote add origin ...`) and push approved commit.

## Phase 2 — Vercel Project Configuration
- [ ] Import GitHub repo into Vercel (Next.js preset, Node `20.x`).
- [ ] Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Sensitive), and `NEXT_PUBLIC_SITE_URL` for Preview/Staging.
- [ ] Trigger initial staging deployment and verify build succeeds.

## Phase 3 — Supabase Auth & Smoke Test
- [ ] Update Supabase Staging **Site URL** and **Redirect URLs** with the deployed Vercel staging HTTPS domain.
- [ ] Provision initial staging `super_admin` via Supabase Dashboard (Auth → Users + `profiles` + `user_roles`).
- [ ] Execute `docs/deployment/POST_DEPLOYMENT_SMOKE_TEST.md` against the Vercel staging URL.

## Phase 4 — Production Gate (Do NOT Promote to Production Until Complete)
- [ ] Migrate rate limiter from in-memory (`src/lib/security/rate-limit.ts`) to Upstash Redis.
- [ ] Confirm organizational decisions: `letter_number_format`, `letter_approver_position_codes`, `documents.read_restricted`, `finance.approve`, `recruitment.decide`, `koordinator_divisi`, `pengurus`.
- [ ] Configure Supabase Storage buckets & policies for document uploads.
