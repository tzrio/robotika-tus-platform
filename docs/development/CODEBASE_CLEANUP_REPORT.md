# Codebase Cleanup & Refactoring Report — Phase 4G.1

## 1. Initial Repository Assessment
- Source code across `src/`, `tests/`, and `supabase/migrations/` was already written in English with consistent TypeScript strictness and Next.js 16 App Router conventions.
- Identified cleanup opportunities:
  1. Duplicated helper utilities (`UUID_REGEX`, `unwrapOne`, `countUniqueById`) across 4 Supabase repository files.
  2. Flat `docs/` root containing 35+ mixed architecture, database, security, and historical Phase 4A/4B reports.
  3. Missing `/test-results/` and `/playwright-report/` entries in `.gitignore`.
  4. `README.md` needed an up-to-date English overview reflecting the live Supabase architecture, 16 migrations, and Vercel deployment docs.

## 2. Refactoring Summary
- **Shared Repository Helpers:** Created `src/lib/supabase/repositories/helpers.ts` (`UUID_REGEX`, `unwrapOne`, `countUniqueById`) and refactored:
  - `src/lib/supabase/repositories/operational-rms.ts`
  - `src/lib/supabase/repositories/administration-rms.ts`
  - `src/lib/supabase/repositories/engineering-analytics-rms.ts`
  - `src/lib/supabase/repositories/dashboard-and-details.ts`
- **File Hygiene:** Added `/test-results/` and `/playwright-report/` to `.gitignore`.

## 3. Documentation Organization
- **Moved (34 files organized into 5 logical folders; 0 historical docs deleted):**
  - `docs/architecture/` (6 files)
  - `docs/database/` (3 files)
  - `docs/security/` (4 files)
  - `docs/deployment/` (+1 file: `DEPLOYMENT_AND_OPERATIONS_RUNBOOK.md`)
  - `docs/archive/phase4-reports/` (20 historical Phase 4A/4B reports preserved intact)
- **Updated:** `README.md` rewritten in professional English with accurate architecture, setup, testing, and security guidance.

## 4. Security Preservation Review
- Zero changes to migrations `0001`–`0016`, `supabase/seed.sql`, RLS policies, triggers, RPCs, or permission mappings.
- Zero `service_role` usage introduced; `.env.local` remains git-ignored.

## 5. Remaining Technical Debt & Known Limitations
- Legacy mock stores in `src/features/*` remain solely for legacy unit tests (`src/features/*/service.test.ts`); zero production pages import them.
- In-memory rate limiter (`src/lib/security/rate-limit.ts`) should be migrated to Upstash Redis before multi-instance production deployment.
- Organizational decisions remain pending for `letter_number_format`, `letter_approver_position_codes`, `documents.read_restricted`, `finance.approve`, `recruitment.decide`, `koordinator_divisi`, and `pengurus`.
