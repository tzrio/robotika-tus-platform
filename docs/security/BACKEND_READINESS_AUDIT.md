# Backend Readiness Audit — Robotika TUS Platform

**Audit Date:** 2026-12-24  
**Scope:** Full frontend codebase (`/home/ros2class/robotika-tus-platform`) at completion of Phase 3  
**Mode:** Read-only audit & blueprint (no source code, dependencies, or DB modified)

---

## 1. Current Implementation Inventory (Actual State)

| Area | Implemented Modules / Routes | Data Layer Today |
|---|---|---|
| **Public Website** | `/`, `/about`, `/divisions`, `/divisions/[slug]`, `/activities`, `/activities/[slug]`, `/achievements`, `/achievements/[slug]`, `/news`, `/news/[slug]`, `/recruitment`, `/contact` | `src/features/public/repository.ts` reading `src/data/mock/public.ts` & `divisions.ts`; `/recruitment` form writes to `applicantsStore` |
| **Core RMS** | `/portal` (7 role dashboards), `/portal/members`, `/portal/members/[id]`, `/portal/divisions`, `/portal/divisions/[id]`, `/portal/events`, `/portal/events/[id]`, `/portal/attendance`, `/portal/tasks`, `/portal/tasks/[id]` | `src/data/mock/rms-stores.ts` (6 `localStorage` stores) + `src/features/dashboard/repository.ts` |
| **Admin & Talent RMS** | `/portal/documents`, `/portal/letters`, `/portal/letters/[id]`, `/portal/finance`, `/portal/inventory`, `/portal/recruitment`, `/portal/recruitment/[id]` | `src/data/mock/admin-stores.ts` (9 `localStorage` stores) |
| **Engineering, Insight & System** | `/portal/structure`, `/portal/projects`, `/portal/projects/[id]`, `/portal/knowledge`, `/portal/knowledge/[id]`, `/portal/analytics`, `/portal/settings` | `src/data/mock/phase3-stores.ts` (6 `localStorage` stores) |
| **Auth & RBAC** | `/login`, `src/lib/auth/mock-session.tsx`, `src/lib/rbac/permissions.ts` | Simulated browser `localStorage` role switcher (`rms.mock-session.v1`) — **zero security** |
| **Automated Tests** | 13 Vitest files (26 unit tests) + Playwright QA scripts | Pure business logic tested; no DB/RLS integration tests yet |

---

## 2. Backend Readiness Assessment

### Strengths (Ready for Phase 4)
1. **Clean domain separation:** Pure business rules live in `src/features/*/service.ts` and Zod validation schemas in `src/features/*/schemas.ts`, ready to be reused directly inside Next.js Server Actions / Route Handlers.
2. **Consistent entity boundaries:** 21 modular `localStorage` stores map cleanly to normalized PostgreSQL tables without giant monolithic objects.
3. **No duplicated public/internal recruitment:** `/recruitment` already writes to the same `applicantsStore` used by `/portal/recruitment`.
4. **Honest mock boundaries:** Sample data, placeholder contact details (`.example`), and simulated auth are explicitly flagged throughout the UI.

### Architectural Gaps & Code Findings (Documented Only — Not Modified in 4A)
1. **Direct store imports in Client Components:** Several Phase 3 components import `rms-stores.ts`, `admin-stores.ts`, and `phase3-stores.ts` directly instead of calling an async repository interface. **Action for Phase 4B/4C:** Introduce async repository adapters per feature (`src/features/<module>/repository.ts`) backed by Supabase Server Actions / Server Components.
2. **Denormalized string names alongside IDs:** Mock entities such as `Member.divisionName`, `OrgEvent.division`, `RoboticsProject.leaderName`, and `KnowledgeArticle.authorName` store display strings alongside foreign IDs. **Action for Phase 4:** Normalize in PostgreSQL using foreign keys (`division_id`, `member_period_id`, `profile_id`) and resolve names via SQL joins/views.
3. **Hardcoded `periodId = "p-2027"` defaults & `authorMemberId = "m-001"`:** Some mock form handlers default to `"p-2027"` or `"m-001"`. **Action for Phase 4:** Resolve active `period_id` from `organization_periods WHERE is_current = true` and `actor` from `auth.uid()` on the server.
4. **Concurrency-sensitive operations in client memory:**
   - Letter numbering (`issueLetterNumber`) is not safe under concurrent multi-user issuance until backed by a PostgreSQL transaction + `FOR UPDATE` row lock.
   - Inventory borrowing (`borrowInventoryItem`) can oversell stock under concurrent requests until backed by an atomic PostgreSQL transaction + `CHECK (quantity_available >= 0)`.
5. **Recruitment scoring immutability:** Currently `computeApplicantEvaluation` recalculates dynamically from `recruitmentConfigStore`. Changing weights in Settings would retroactively alter historical applicant scores. **Action for Phase 4:** Snapshot `scoring_config_json` and `final_score_snapshot` on `recruitment_decisions` at decision time.
6. **Public content vs. RMS entities:** `PublicActivity`, `PublicNewsItem`, and `PublicAchievement` live in `src/data/mock/public.ts` separately from RMS `events`. **Action for Phase 4:** Unify public events with `events.is_public = true AND status != 'draft'`, and manage `news_articles` and `achievements` from RMS with `status = 'published'`.
7. **Unconfirmed Organizational Decisions (Blockers before Production Seed):**
   - Final RBAC permission matrix confirmation (`docs/FINAL_RBAC_MATRIX.md`).
   - Official letter number format pattern (currently placeholder `{seq}/{code}/{num}/ROBOTIKA-TUS/{year}`).
   - Final recruitment component weights (beyond confirmed 20% interview) and division-specific passing grades.
   - Official organization history, vision/mission, contact email, social links, and verified achievements.

---

## 3. Readiness Verdict

**Ready to proceed to Phase 4B (Supabase Schema, Migrations, Auth & RLS)** once a Supabase project (or local Docker Supabase instance) is provisioned and the open organizational decisions above are acknowledged.
