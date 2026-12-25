# Architecture

## 1. Stack

| Concern            | Choice                                                                | Notes                                               |
| ------------------ | --------------------------------------------------------------------- | --------------------------------------------------- |
| Framework          | Next.js (App Router), React, TypeScript                               | Single deployable app; Server Components by default |
| Styling            | Tailwind CSS v4 + CSS design tokens                                   | Tokens in `src/styles/tokens` / `globals.css`       |
| Components         | shadcn/ui pattern (Radix primitives, copied into `src/components/ui`) | Added incrementally, only what is used              |
| Icons / charts     | Lucide, Recharts                                                      | Charts only where they inform                       |
| Forms / validation | React Hook Form + Zod                                                 | Same Zod schemas reused server-side in Phase 4      |
| Database           | PostgreSQL (Supabase-managed)                                         | SQL migrations in `supabase/migrations` (Phase 4)   |
| Auth               | Supabase Auth via `@supabase/ssr` (cookie sessions)                   | Phase 4                                             |
| File storage       | Supabase Storage, **private buckets**, signed URLs                    | Phase 4                                             |
| Tests              | Vitest (unit/integration), Playwright (E2E)                           | Added when first needed                             |

Supabase is a single provider for DB + Auth + Storage, avoiding extra services. See ADR-002.

## 2. Layered design

```
┌──────────────────────────────────────────────────────────┐
│ app/  (routes, layouts, loading/error boundaries)        │  UI composition only
├──────────────────────────────────────────────────────────┤
│ features/<module>/components  (module-specific UI)       │
│ components/{ui,shared,navigation,dashboard}              │  presentation
├──────────────────────────────────────────────────────────┤
│ features/<module>/service.ts   (business rules, pure)    │  domain logic
│ features/<module>/schemas.ts   (Zod validation)          │
├──────────────────────────────────────────────────────────┤
│ features/<module>/repository.ts (interface)              │  data access contract
│ data/mock/**   (mock implementation – Phase 1–3)         │
│ data/supabase/** (real implementation – Phase 4)         │  swapped by config
├──────────────────────────────────────────────────────────┤
│ lib/auth  lib/rbac  lib/utils                            │  cross-cutting
└──────────────────────────────────────────────────────────┘
```

Rules:

- UI never imports from `data/mock` directly; it calls a feature repository/service.
- Business rules (letter numbering, recruitment scoring, task status transitions) are **pure functions**
  in `service.ts` so they are unit-testable and reusable on the server.
- Repositories return typed domain objects from `src/types`.
- Mock data is flagged: every mock module exports from `src/data/mock/` and the portal shows a
  visible "Mock data" indicator while the mock repository is active.

## 3. Folder structure

```
src/
├── app/
│   ├── (public)/          public site (layout: header + footer)
│   ├── (auth)/login       auth screens
│   └── portal/            RMS (layout: sidebar + header)
├── components/
│   ├── ui/                design-system primitives (Button, Input, Table, …)
│   ├── shared/            cross-feature (PageHeader, StatCard, EmptyState, …)
│   ├── navigation/        public nav, portal sidebar, breadcrumbs, user menu
│   └── dashboard/         dashboard widgets
├── features/<module>/     components, schemas, service, repository
├── lib/                   utils, rbac, auth, config
├── hooks/
├── types/                 domain types
├── data/mock/             realistic mock data (Phase 1–3 only)
└── styles/
docs/
supabase/                  migrations, seed, RLS policies (Phase 4)
```

## 4. Routing

| Group      | Layout                         | Auth                                                                        |
| ---------- | ------------------------------ | --------------------------------------------------------------------------- |
| `(public)` | Public header/footer           | None                                                                        |
| `(auth)`   | Minimal centered shell         | None (redirects when signed in – Phase 4)                                   |
| `portal`   | Sidebar + header + breadcrumbs | Required (Phase 4: enforced by middleware **and** per-request checks + RLS) |

Portal navigation is generated from a single `navigation config` filtered by permission keys,
so adding a module = one config entry + a route.

## 5. Mock vs. real boundary

- `src/lib/auth/mock-session.ts` — **simulates** a signed-in user and role switching for UI work. No security value.
- Phase 4 replaces it with Supabase sessions. The `Session` / `Permission` TypeScript contracts stay identical.
- Role switching UI is shown only when `NEXT_PUBLIC_ENABLE_MOCK_ROLE_SWITCHER=true` and is removed from production builds.

## 6. Cross-cutting concerns

- **Validation:** Zod schemas shared between forms and (later) server actions / route handlers.
- **Errors:** route-level `error.tsx`, `not-found.tsx`, typed `Result` for service calls.
- **Period context:** portal has a management-period selector; all period-scoped queries take `periodId`.
- **Audit:** Phase 4 — DB triggers + server actions write to `audit_logs`.
- **Secrets:** only `NEXT_PUBLIC_*` values reach the browser; service-role key is server-only and never imported in client code.
