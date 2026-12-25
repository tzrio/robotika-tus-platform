# Data Migration Plan (Mock Stores → Supabase PostgreSQL)

**Status:** Phase 4A Blueprint (No migration executed)

---

## 1. Current Mock Stores Inventory (21 `localStorage` Keys)

| Registry File | Stores | Disposition for Production |
|---|---|---|
| `src/data/mock/rms-stores.ts` | `members`, `divisions`, `events`, `attendance`, `programs`, `tasks` | **Discard sample rows**; seed only real confirmed divisions & real members |
| `src/data/mock/admin-stores.ts` | `documents`, `letters`, `letter-sequences`, `transactions`, `budgets`, `inventory-items`, `inventory-loans`, `applicants`, `recruitment-config` | **Discard sample rows**; seed only 6 `letter_categories` (`SK/01–SPn/06`) and initial `recruitment_batches` config |
| `src/data/mock/phase3-stores.ts` | `periods`, `structure`, `projects`, `knowledge`, `org-settings`, `config-history` | **Discard sample rows**; seed confirmed `organization_periods` (2027) and `organization_settings` |

---

## 2. Clean Production Seed Order (Respecting Foreign Keys)

1. `roles`, `permissions`, `role_permissions` (RBAC baseline).
2. `letter_categories` (`SK/01`, `SU/02`, `SPm/03`, `SPb/04`, `SPp/05`, `SPn/06`).
3. `organization_periods` (initial active period, e.g. `2027`, `is_current = true`).
4. `divisions` (4 initial configurable divisions: Software, Mechanical, Electrical, Kominfo).
5. `organization_settings` (confirmed org profile, contact email, letter format).
6. First `super_admin` account via Supabase Auth + `profiles` + `user_roles`.
7. Initial `org_positions` for the active period.
8. Real members imported via admin CSV/form (never copy mock `*.example` emails or sample NIMs).

---

## 3. Pre-Production Cleanup & Validation

- **Zero sample leakage:** Run a verification query confirming zero rows with `@student.tus.example`, `@robotika-tus.example`, or titles containing `"Sample:"` or `"[Placeholder"`.
- **Duplicate prevention:** Enforce `UNIQUE` constraints on `profiles.nim`, `profiles.email`, `divisions.slug`, `letters.issued_number`, and `inventory_items.code`.
- **Rollback strategy:** Keep SQL migrations strictly forward-numbered (`0001_*.sql` … `0010_*.sql`) and test full `db reset` on a staging/local Supabase branch before applying to production.
