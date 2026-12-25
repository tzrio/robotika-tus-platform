# Robotika TUS Platform

Official web platform and Robotika Management System (RMS) for **UKM Robotika Telkom University Surabaya**.

## Technology Stack
- **Framework:** Next.js 16 (App Router, Server Components, Server Actions, Turbopack)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 (industrial technology design system)
- **Backend & Database:** Supabase (PostgreSQL 15+, Row Level Security, Security-Barrier Views, Transactional RPCs, Supabase Auth)
- **Testing:** Vitest (unit & security tests), Playwright (browser E2E), PostgreSQL `psql` (SQL integration & concurrency tests)
- **Hosting Target:** Vercel (Node.js 20.x serverless runtime)

## Architecture Overview
- **Public Website (`src/app/(public)/`):** Live data powered by 7 `security_barrier` PostgreSQL views (`public_divisions`, `public_events`, `public_news`, `public_achievements`, `public_recruitment_batches`, `public_organization_periods`, `public_org_positions`) via anon client. Public forms (`/api/public/contact`, `/api/public/recruitment`) are server-gated with origin validation, honeypot, Zod validation, and rate limiting.
- **RMS Portal (`src/app/portal/`):** 16 authenticated modules protected by server-side `getVerifiedServerSession()`, `checkServerPermission()`, and PostgreSQL RLS across 40 physical tables.
- **Database Migrations (`supabase/migrations/`):** 16 immutable migrations (`0001`–`0016`) covering schema, RBAC hardening, officer-`anggota` pairing, transactional RPCs (`rpc_issue_letter`, `rpc_borrow_item`, `rpc_return_item`, `rpc_transfer_applicant`, `rpc_activate_period`), and atomic `audit_logs` triggers.

## Repository Structure
```text
├── docs/
│   ├── architecture/        # System & Supabase architecture, technical decisions
│   ├── database/            # Final 40-table blueprint & migration plans
│   ├── security/            # RBAC matrix & security audits
│   ├── deployment/          # Staging readiness, Vercel setup, smoke tests, rollback
│   ├── development/         # Codebase cleanup & engineering reports
│   └── archive/             # Historical Phase 4A/4B audit reports
├── src/
│   ├── app/
│   │   ├── (auth)/          # /login
│   │   ├── (public)/        # Public CMS & landing pages
│   │   ├── api/             # /api/auth/logout, /api/public/*
│   │   └── portal/          # 16 RMS modules + detail pages + Server Actions
│   ├── components/          # Shared UI components
│   ├── features/            # Feature schemas, types & legacy service tests
│   └── lib/
│       ├── rbac/            # Permission catalog
│       ├── security/        # Origin validation & rate limiter
│       └── supabase/        # SSR clients, auth helpers & server-only repositories
├── supabase/
│   ├── migrations/          # 0001–0016 PostgreSQL migrations
│   ├── seed.sql             # Deterministic baseline seed (9 roles, 63 permissions)
│   └── tests/               # SQL integration, concurrency & local E2E role fixtures
└── tests/e2e/               # Playwright browser E2E suites
```

## Prerequisites
- Node.js `20.x`
- Docker & Supabase CLI (`npx supabase@latest`) for local PostgreSQL testing

## Local Development Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
3. Start local Supabase and apply migrations + baseline seed:
   ```bash
   npx supabase@latest start
   npx supabase@latest db reset
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## Environment Variables
See [`.env.example`](.env.example) and [`docs/deployment/VERCEL_ENVIRONMENT_VARIABLES.md`](docs/deployment/VERCEL_ENVIRONMENT_VARIABLES.md):
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Public anon/publishable key
- `SUPABASE_SECRET_KEY` — **Server-only** key (restricted to `src/lib/supabase/admin.ts`)
- `NEXT_PUBLIC_SITE_URL` — Optional canonical origin for strict `Origin` header validation

## Testing & Build Commands
```bash
npx tsc --noEmit          # TypeScript typecheck
npx eslint .              # ESLint
npx vitest run            # Unit & security tests (29 files, 106 tests)
npm run build             # Next.js production build
npx playwright test       # Browser E2E (requires local server & env vars)
```

## Deployment & Security Notes
- Deployment checklists: [`docs/deployment/VERCEL_SETUP.md`](docs/deployment/VERCEL_SETUP.md) and [`docs/deployment/VERCEL_DEPLOYMENT_CHECKLIST.md`](docs/deployment/VERCEL_DEPLOYMENT_CHECKLIST.md).
- `SUPABASE_SECRET_KEY` is never exposed to browser bundles or RMS queries.
- Workflows pending organizational approval (`letter_number_format`, `letter_approver_position_codes`, `documents.read_restricted`, `finance.approve`, `recruitment.decide`) remain fail-closed.
