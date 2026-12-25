# Final Database Blueprint (PostgreSQL / Supabase) — Reconciled (Phase 4A.1)

**Status:** Phase 4A.1 Validated Blueprint (Design Only — No SQL executed)  
**Target Engine:** PostgreSQL 15+ (Supabase)  
**Actual Physical Table Count:** **40 tables** (reconciled from the prior miscounted "34" which grouped 4 pairs into single rows, plus `event_documentation` and `contact_inquiries` identified during application coverage validation).  
**Primary Key Strategy:** `uuid DEFAULT gen_random_uuid()` for transactional entities; `text` natural PKs only for small static/config lookup tables (`letter_categories`, `organization_settings`).  
**Monetary Type:** `numeric(14,2)` in IDR (never `float`/`real`).  
**Timestamps:** `timestamptz NOT NULL DEFAULT now()` (`created_at`, `updated_at` maintained via trigger).

---

## 1. Complete Physical Table Inventory (40 Tables)

### A. Identity & RBAC (5 tables)
| # | Table | PK | Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|---|
| 1 | `profiles` | `id uuid` | `id -> auth.users(id) ON DELETE CASCADE` | `UNIQUE(nim)`, `UNIQUE(email)`, `NOT NULL (full_name, email)`; index on `nim` |
| 2 | `roles` | `id uuid` | — | `UNIQUE(key)`; seeded with 9 internal roles (`super_admin`..`applicant`) |
| 3 | `permissions` | `id uuid` | — | `UNIQUE(key)` (`module.action`) |
| 4 | `role_permissions` | `(role_id, permission_id)` | `role_id -> roles(id) ON DELETE CASCADE`, `permission_id -> permissions(id) ON DELETE CASCADE` | Composite PK |
| 5 | `user_roles` | `id uuid` | `user_id -> profiles(id)`, `role_id -> roles(id)`, `period_id -> organization_periods(id) NULL`, `division_id -> divisions(id) NULL`, `granted_by -> profiles(id)` | Partial `UNIQUE(user_id, role_id, COALESCE(period_id, '00000000-0000-0000-0000-000000000000')) WHERE revoked_at IS NULL`; index on `(user_id) WHERE revoked_at IS NULL` |

### B. Organization, Periods & Structure (6 tables)
| # | Table | PK | Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|---|
| 6 | `organization_periods` | `id uuid` | — | `UNIQUE(name)`, `CHECK (status IN ('planned','active','archived'))`, `CHECK (ends_on >= starts_on)`, partial `UNIQUE (is_current) WHERE is_current = true` |
| 7 | `divisions` | `id uuid` | — | `UNIQUE(slug)`, `UNIQUE(code)`, `NOT NULL (name, code, slug)`; index on `sort_order` |
| 8 | `members` | `id uuid` | `profile_id -> profiles(id) UNIQUE`, `joined_period_id -> organization_periods(id)` | `UNIQUE(member_no)`, `CHECK (status IN ('active','alumni','inactive','resigned'))` |
| 9 | `org_positions` | `id uuid` | `period_id -> organization_periods(id)`, `parent_position_id -> org_positions(id) ON DELETE RESTRICT`, `division_id -> divisions(id) NULL` | `UNIQUE(period_id, code)`, `CHECK (parent_position_id IS DISTINCT FROM id)`; index on `(period_id, sort_order)` |
| 10 | `member_periods` | `id uuid` | `member_id -> members(id)`, `period_id -> organization_periods(id)`, `division_id -> divisions(id)`, `position_id -> org_positions(id) NULL` | `UNIQUE NULLS NOT DISTINCT (member_id, period_id, position_id)` (PG 15: prevents duplicate NULL-position rows in same period while allowing multiple distinct positions); index on `(period_id, division_id)` |
| 11 | `organization_settings` | `key text` | `updated_by -> profiles(id) NULL` | `value jsonb NOT NULL` |

### C. Operations: Events, Attendance, Programs & Tasks (7 tables)
| # | Table | PK | Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|---|
| 12 | `events` | `id uuid` | `period_id -> organization_periods(id)`, `division_id -> divisions(id) NULL`, `pic_member_id -> members(id)` | `UNIQUE(slug)`, `CHECK (status IN ('draft','planned','ongoing','completed','cancelled'))`, `CHECK (ends_at IS NULL OR ends_at >= starts_at)`; index on `(period_id, starts_at)` and `(is_public, status)` |
| 13 | `event_participants` | `id uuid` | `event_id -> events(id) ON DELETE CASCADE`, `member_id -> members(id)` | `UNIQUE(event_id, member_id)`, `CHECK (role IN ('Participant','Committee','Speaker'))` |
| 14 | `event_documentation` | `id uuid` | `event_id -> events(id) ON DELETE CASCADE`, `file_id -> files(id) NULL`, `added_by -> profiles(id)` | `CHECK (doc_type IN ('Minutes','Photos','Report','Slides'))`; index on `event_id` |
| 15 | `attendance_records` | `id uuid` | `event_id -> events(id) ON DELETE CASCADE`, `member_id -> members(id)`, `recorded_by -> profiles(id)` | `UNIQUE(event_id, member_id)`, `CHECK (status IN ('present','late','excused','absent','online_exception'))`; index on `member_id` |
| 16 | `programs` | `id uuid` | `period_id -> organization_periods(id)`, `division_id -> divisions(id) NULL`, `pic_member_id -> members(id)` | `CHECK (status IN ('planned','active','completed','archived'))`; index on `(period_id, division_id)` |
| 17 | `tasks` | `id uuid` | `program_id -> programs(id) ON DELETE CASCADE`, `assignee_member_id -> members(id)`, `division_id -> divisions(id) NULL` | `CHECK (status IN ('not_started','in_progress','submitted','under_review','revision_required','completed'))`, `CHECK (priority IN ('low','medium','high'))`; index on `(program_id, status)` and `assignee_member_id` |
| 18 | `task_submissions` | `id uuid` | `task_id -> tasks(id) ON DELETE CASCADE`, `submitted_by -> profiles(id)`, `file_id -> files(id) NULL`, `reviewer_id -> profiles(id) NULL` | `CHECK (review_status IN ('pending','approved','revision_required'))`; index on `(task_id, submitted_at DESC)` |

### D. Administration: Files, Documents, Letters, Finance & Inventory (10 tables)
| # | Table | PK | Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|---|
| 19 | `files` | `id uuid` | `uploaded_by -> profiles(id)` | `UNIQUE(bucket, storage_path)`, `CHECK (size_bytes > 0)` |
| 20 | `documents` | `id uuid` | `period_id -> organization_periods(id)`, `owner_id -> profiles(id)`, `division_id -> divisions(id) NULL`, `file_id -> files(id)` | `CHECK (visibility IN ('public','members','division','restricted'))`, `CHECK (status IN ('draft','active','archived'))`; index on `(period_id, category, status)` |
| 21 | `letter_categories` | `code text` | — | `UNIQUE(numeric_code)`; seeded: `SK/01`, `SU/02`, `SPm/03`, `SPb/04`, `SPp/05`, `SPn/06` |
| 22 | `letter_sequences` | `(year, category_code)` | `category_code -> letter_categories(code)` | `CHECK (last_number >= 0)`; locked via `FOR UPDATE` in `rpc_issue_letter` |
| 23 | `letters` | `id uuid` | `period_id -> organization_periods(id)`, `category_code -> letter_categories(code)`, `created_by -> profiles(id)` | `UNIQUE(issued_number)`, `UNIQUE(issued_year, category_code, sequence_no)`, `CHECK (status IN ('draft','pending_approval','approved','rejected','issued','archived','void'))`, `CHECK (signature_status IN ('unsigned','pending','signed'))` |
| 24 | `letter_approvals` | `id uuid` | `letter_id -> letters(id) ON DELETE CASCADE`, `approver_id -> profiles(id)` | `CHECK (decision IN ('approved','rejected'))`; index on `letter_id` |
| 25 | `budgets` | `id uuid` | `period_id -> organization_periods(id)`, `division_id -> divisions(id) NULL` | `allocated_amount numeric(14,2) CHECK (allocated_amount >= 0)`, `CHECK (status IN ('active','closed'))` |
| 26 | `financial_transactions` | `id uuid` | `period_id -> organization_periods(id)`, `division_id -> divisions(id) NULL`, `budget_id -> budgets(id) NULL`, `receipt_file_id -> files(id) NULL`, `recorded_by -> profiles(id)`, `approved_by -> profiles(id) NULL`, `reverses_transaction_id -> financial_transactions(id) NULL` | `amount numeric(14,2) CHECK (amount > 0)`, `CHECK (kind IN ('income','expense'))`, `CHECK (status IN ('pending','approved','rejected'))`, `CHECK (reverses_transaction_id IS DISTINCT FROM id)`, partial `UNIQUE (reverses_transaction_id) WHERE reverses_transaction_id IS NOT NULL AND status != 'rejected'` (prevents double reversal); trigger blocks UPDATE/DELETE when `status = 'approved'`; index on `(period_id, status, transaction_date)` |
| 27 | `inventory_items` | `id uuid` | — | `UNIQUE(code)`, `CHECK (quantity_total >= 0)`, `CHECK (quantity_available >= 0 AND quantity_available <= quantity_total)`, `CHECK (condition IN ('available','borrowed','damaged','under_maintenance'))` |
| 28 | `inventory_loans` | `id uuid` | `item_id -> inventory_items(id) ON DELETE RESTRICT`, `borrower_member_id -> members(id)` | `CHECK (quantity > 0)`, `CHECK (status IN ('borrowed','returned'))`; index on `(item_id, status)` |

### E. Talent, Engineering, Public CMS, Audit & System (12 tables)
| # | Table | PK | Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|---|
| 29 | `recruitment_batches` | `id uuid` | `period_id -> organization_periods(id)` | `CHECK (status IN ('announced_not_open','open','closed'))`, `scoring_config jsonb NOT NULL`, `passing_grades jsonb NOT NULL` |
| 30 | `recruitment_applicants` | `id uuid` | `batch_id -> recruitment_batches(id)`, `profile_id -> profiles(id) NULL`, `preferred_division_id -> divisions(id)`, `second_choice_division_id -> divisions(id) NULL`, `decided_by -> profiles(id) NULL`, `transferred_member_id -> members(id) NULL` | `UNIQUE(batch_id, nim)`, `CHECK (stage IN ('registered','interview','trial','exam','decision','accepted','rejected','withdrawn'))`, `CHECK (transferred_member_id IS NULL OR decision = 'accepted')`, `CHECK (transferred_member_id IS NULL OR profile_id IS NOT NULL)`, `CHECK (interview_scores IS NULL OR (array_ndims(interview_scores) = 1 AND array_lower(interview_scores, 1) = 1 AND array_upper(interview_scores, 1) = 4 AND cardinality(interview_scores) = 4 AND interview_scores[1] IS NOT NULL AND interview_scores[1] BETWEEN 1 AND 5 AND interview_scores[2] IS NOT NULL AND interview_scores[2] BETWEEN 1 AND 5 AND interview_scores[3] IS NOT NULL AND interview_scores[3] BETWEEN 1 AND 5 AND interview_scores[4] IS NOT NULL AND interview_scores[4] BETWEEN 1 AND 5))` (3VL-safe), `final_score_snapshot numeric(6,2)`, `config_snapshot jsonb`; index on `(batch_id, stage)` |
| 31 | `projects` | `id uuid` | `period_id -> organization_periods(id)`, `division_id -> divisions(id) NULL`, `leader_member_id -> members(id)` | `CHECK (status IN ('planning','active','on_hold','completed','cancelled'))`, `budget numeric(14,2) CHECK (budget >= 0)` |
| 32 | `project_members` | `(project_id, member_id)` | `project_id -> projects(id) ON DELETE CASCADE`, `member_id -> members(id)` | Composite PK |
| 33 | `project_milestones` | `id uuid` | `project_id -> projects(id) ON DELETE CASCADE`, `pic_member_id -> members(id)` | `CHECK (status IN ('not_started','in_progress','completed'))`, `CHECK (progress BETWEEN 0 AND 100)`; index on `project_id` |
| 34 | `knowledge_articles` | `id uuid` | `author_id -> profiles(id)`, `division_id -> divisions(id) NULL`, `project_id -> projects(id) NULL` | `UNIQUE(slug)`, `CHECK (status IN ('draft','in_review','published','archived'))`; GIN index on `tags` and FTS |
| 35 | `knowledge_revisions` | `id uuid` | `article_id -> knowledge_articles(id) ON DELETE CASCADE`, `edited_by -> profiles(id)` | Append-only; index on `(article_id, edited_at DESC)` |
| 36 | `news_articles` | `id uuid` | `author_id -> profiles(id)`, `cover_file_id -> files(id) NULL` | `UNIQUE(slug)`, `CHECK (status IN ('draft','in_review','published','archived'))`; index on `(status, published_at DESC)` |
| 37 | `achievements` | `id uuid` | `period_id -> organization_periods(id) NULL`, `division_id -> divisions(id) NULL` | `UNIQUE(slug)`, `CHECK (status IN ('draft','published','archived'))` |
| 38 | `contact_inquiries` | `id uuid` | `handled_by -> profiles(id) NULL` | `CHECK (topic IN ('general','collaboration','sponsorship','recruitment','other'))`, `CHECK (status IN ('new','in_progress','resolved'))` |
| 39 | `notifications` | `id uuid` | `user_id -> profiles(id) ON DELETE CASCADE` | Index on `(user_id, read_at) WHERE read_at IS NULL` |
| 40 | `audit_logs` | `id uuid` | `actor_id -> profiles(id) NULL` | Append-only (`REVOKE UPDATE, DELETE`); index on `(entity_type, entity_id)` and `created_at DESC` |

---

## 2. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    profiles ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : mapped
    profiles ||--o| members : becomes
    organization_periods ||--o{ member_periods : scopes
    members ||--o{ member_periods : history
    divisions ||--o{ member_periods : belongs
    organization_periods ||--o{ org_positions : defines
    org_positions ||--o{ org_positions : parent_of
    org_positions ||--o{ member_periods : holds

    organization_periods ||--o{ events : schedules
    divisions ||--o{ events : hosts
    events ||--o{ event_participants : registers
    events ||--o{ event_documentation : documents
    events ||--o{ attendance_records : tracks
    members ||--o{ attendance_records : attends

    organization_periods ||--o{ programs : runs
    programs ||--o{ tasks : contains
    tasks ||--o{ task_submissions : receives

    organization_periods ||--o{ documents : stores
    files ||--o{ documents : attaches
    letter_categories ||--o{ letter_sequences : counts
    letter_categories ||--o{ letters : categorizes
    letters ||--o{ letter_approvals : trails

    organization_periods ||--o{ budgets : allocates
    budgets ||--o{ financial_transactions : tracks
    inventory_items ||--o{ inventory_loans : loaned_as

    organization_periods ||--o{ recruitment_batches : opens
    recruitment_batches ||--o{ recruitment_applicants : receives
    divisions ||--o{ recruitment_applicants : preferred

    organization_periods ||--o{ projects : tracks
    projects ||--o{ project_members : staffed_by
    projects ||--o{ project_milestones : has
    projects ||--o{ knowledge_articles : documented_by
    knowledge_articles ||--o{ knowledge_revisions : history
```
