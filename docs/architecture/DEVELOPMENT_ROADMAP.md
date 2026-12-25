# Development Roadmap

Legend: ✅ done & verified · 🟡 in progress · ⬜ planned

| Phase | Scope                                                                                           | Status |
| ----- | ----------------------------------------------------------------------------------------------- | ------ |
| 0     | Discovery, architecture, documentation                                                          | ✅     |
| 1     | Design system, layouts, public home, portal shell, portal dashboard                             | ✅     |
| 2     | Remaining public pages (About, Divisions, Activities, Achievements, News, Recruitment, Contact) | ✅     |
| 3     | RMS frontend modules on mock data (All 15 modules ✅)                                           | ✅     |
| 4     | PostgreSQL/Supabase, auth, RBAC/RLS, APIs, storage, audit                                       | ⬜     |
| 5     | Testing & security review                                                                       | ⬜     |
| 6     | Deployment & handover docs                                                                      | ⬜     |

## Phase 1 — first implementation set (current)

**Verified so far:** typecheck, lint, 9 unit tests, production build, HTTP smoke test of all 34 routes (`scripts/smoke.sh`).
**Not yet verified:** visual/responsive review in a real browser (no usable browser in the dev environment), keyboard/accessibility audit, E2E tests (Playwright not installed yet).
**Known gaps:** only Home and Divisions are real public pages; portal modules other than the dashboard are placeholders; DataTable is exercised only on the dashboards.


1. Design tokens, fonts, global styles.
2. UI primitives (button, badge, card, input, table, dialog, dropdown, tabs, tooltip, toast, skeleton, alert, empty/error states).
3. Shared components (PageHeader, StatCard, StatusBadge, Breadcrumbs).
4. Public layout (header/footer) + **Home page**.
5. Portal layout (sidebar, header, breadcrumbs, period selector, notifications, user menu, simulated role switcher).
6. Portal **dashboard** with role-specific widget sets.
7. Verification: type-check, lint, build, manual/automated render checks.

## Phase 2 — Public site

Home ✅(P1) → About → Divisions (+detail) → Activities (+detail) → Achievements → News (+article) → Recruitment → Contact (form with Zod validation; stored in Phase 4).

## Phase 3 — RMS frontend (suggested order)

Auth UI → Members → Divisions → Structure → Events → Attendance → Tasks/Programs → Letters → Documents → Finance → Inventory → Recruitment (scoring engine with unit tests) → Projects → Knowledge → Analytics → Settings.

Each module delivers: repository interface + mock impl, Zod schemas, list page (search/filter/sort/paginate), detail view, create/edit dialog or page, delete confirmation, all five data states, unit tests for business rules.

## Phase 4 — Backend

Supabase project + migrations (see DATABASE_DESIGN.md) → Auth (`@supabase/ssr`) → RBAC seed + RLS → server actions → storage (private buckets) → audit logging → replace mock repositories.

## Phase 5 — Testing/security

Vitest unit/integration, Playwright E2E (login, role dashboards, member creation, division assignment, event creation, attendance, task submission, letter creation, transaction, recruitment evaluation), RLS tests, dependency audit, header/CSP review, rate limiting.

## Phase 6 — Deployment & handover

`DEPLOYMENT.md`, `SECURITY.md`, `USER_GUIDE.md`, env docs, backup/restore runbook, admin guide.

## Open questions for the organization (needed before Phase 4)

1. Confirmed RBAC matrix (see RBAC_DESIGN.md §4).
2. Official letter number format.
3. Final recruitment weights, passing grades per division, absence penalty rules.
4. Real contact info, social accounts, logos, photos, historical content for About/Achievements.
5. Hosting target (Vercel + Supabase cloud vs. self-hosted).
6. Domain name and email sending provider.
