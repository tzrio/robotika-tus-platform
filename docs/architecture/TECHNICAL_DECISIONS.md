# Technical Decisions (ADR log)

## ADR-001 — New project in a subdirectory

**Context:** The workspace is the user's home directory, not a project. **Decision:** Create `~/robotika-tus-platform`; leave all other files untouched. **Consequence:** Open the subfolder as the workspace going forward.

## ADR-002 — Next.js + Supabase (single backend approach)

**Decision:** Next.js server components/actions as the application server; Supabase for PostgreSQL, Auth and private Storage.
**Why:** One managed provider covers DB, auth, storage and RLS, matching the requirement for backend-enforced RBAC with minimal moving parts. No separate API service.
**Alternatives:** Prisma + NextAuth + S3 (more components to own and secure); custom Express API (unnecessary service).
**Risk:** Vendor coupling — mitigated by plain SQL migrations and repository interfaces; Postgres can be self-hosted.
**Environment note:** local Postgres/Docker not currently available → DB tests are deferred until a throwaway/local Supabase instance exists.

## ADR-003 — Repository pattern over mock data

UI calls feature repositories; Phase 1–3 use in-memory mock implementations, Phase 4 swaps to Supabase. Prevents rewrite of UI.

## ADR-004 — Dependencies kept minimal

Disk is limited (~3.9 GB free). Only add libraries at the moment they are used (Radix primitives per component, Recharts when charts are built, RHF/Zod when forms are built).

## ADR-005 — Fonts: Inter + Manrope via `next/font`

(Superseded by the ADR-005 amendment below: Fontsource packages.) System mono stack for codes.

## ADR-006 — Tailwind v4 CSS-first tokens

Design tokens declared with `@theme` in `globals.css`, referenced by semantic names (`bg-surface`, `text-muted`, `border-line`, `bg-signal`). Raw hex values are not used in components.

## ADR-007 — Mock auth is a UI simulation

Mock role switching exists to design role-based dashboards. It is gated by an env flag and clearly labelled; it is never treated as authorization.

## ADR-008 — Letter numbering

Number assigned at **issuance** inside a DB transaction using a per-(year, category) sequence row; unique constraints prevent duplicates; voided numbers are never reused. Format and exact pattern to be confirmed by Sekretaris (e.g. `001/SK/01/ROBOTIKA-TUS/2027` is only a placeholder pattern, to be confirmed).

## ADR-009 — Recruitment scoring is data, not code

Weights, passing grades, absence penalties and bonus points live in `recruitment_scoring_configs`. Only the interview weight (20%) and 1–5 × 4 questions structure are known; everything else is null/unset until finalised. The scoring function refuses to produce a final grade when required config is missing.

## ADR-010 — Git policy

Local `git init` only. No commits, remotes, pushes, or identity changes without explicit owner authorisation.

## ADR-011 — Next.js 16 defaults adjusted

create-next-app enabled `cacheComponents` and `partialPrefetching`. They were **disabled**: they force every dynamic access (dates, cookies, random) into Suspense boundaries, which is unnecessary complexity at this stage. Re-evaluate in Phase 5 (performance). `turbopack.root` is pinned to the project directory because a stray lockfile exists in the home directory.

## ADR-012 — ESLint 9

`eslint-config-next` plugins do not yet support ESLint 10, so ESLint is pinned to `^9`.

## ADR-005 (amended) — Fonts via Fontsource

Inter and Manrope are installed as `@fontsource-variable/*` packages instead of `next/font/google`, so builds need no network access and are reproducible.

## ADR-013 — Frontend permission map is a copy, not the source of truth

`src/lib/rbac/permissions.ts` drives navigation and dashboard gating only. In Phase 4 permissions are seeded in the database and enforced by RLS and server checks; the frontend map should then be generated from, or checked against, that seed.
