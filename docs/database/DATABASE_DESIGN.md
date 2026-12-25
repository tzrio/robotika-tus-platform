# Database Design (PostgreSQL) — Planned

> **Status: design only.** Nothing here is implemented yet (Phase 4). The schema must be
> reviewed before production use. Frontend phases use mock data with the same entity shapes.

## 1. Conventions

- Primary keys: `uuid` (`gen_random_uuid()`); lookup tables may use `text` slugs/codes.
- Every table: `created_at timestamptz default now()`, `updated_at timestamptz` (trigger),
  and where user-authored: `created_by`, `updated_by` → `profiles.id`.
- Soft status via `status` text + `CHECK` (or enum) instead of deletion for historical records.
- Money: `numeric(14,2)` in IDR. Never float.
- Snake_case; plural table names.
- Row-Level Security enabled on **all** tables in `public`.
- Single database; **period-scoped relations** (`period_id`) instead of per-period databases.

## 2. Entity groups

### Identity & access

| Table              | Purpose / key columns                                                                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`         | 1:1 with `auth.users` (`id` = auth uid). `full_name`, `nim`, `email`, `phone`, `study_program`, `intake_year`, `avatar_path`, `is_active`. Person-level data, period-independent. |
| `roles`            | Account roles: `super_admin, ketua, wakil_ketua, sekretaris, bendahara, koordinator_divisi, pengurus, anggota, applicant`. (`public_visitor` = unauthenticated, not stored.)      |
| `permissions`      | `key` (e.g. `finance.read`), `description`.                                                                                                                                       |
| `role_permissions` | `role_id`, `permission_id` (PK both).                                                                                                                                             |
| `user_roles`       | `user_id`, `role_id`, optional `period_id`, `division_id` (scope), `granted_by`, `granted_at`, `revoked_at`.                                                                      |

> The Supabase `auth.users` table is the "users" entity. We do not duplicate credentials.

### Organization & periods

| Table                  | Purpose                                                                                                                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organization_periods` | `name` ("2027"), `starts_on`, `ends_on`, `is_current` (partial unique index: only one current), `status` (planned/active/archived).                                                                                                                 |
| `divisions`            | **Configurable.** `slug` unique, `name`, `description`, `responsibilities jsonb`, `expertise jsonb`, `icon`, `sort_order`, `is_active`. Not period-bound (a division persists); period assignment via `division_periods`.                           |
| `division_periods`     | `division_id`, `period_id`, `coordinator_member_period_id`, unique(division, period). Allows different coordinators/active divisions per period.                                                                                                    |
| `positions`            | Configurable organizational positions: `code`, `name`, `level`, `parent_position_id`, `scope` (organization/division).                                                                                                                              |
| `members`              | Person's membership lifecycle: `profile_id` unique, `joined_period_id`, `status` (active/alumni/inactive/resigned), `member_no`.                                                                                                                    |
| `member_periods`       | **Per-period membership record**: `member_id`, `period_id`, `division_id`, `position_id` nullable, `status`, `started_on`, `ended_on`; unique(member, period, position). This is where organizational positions live – separate from account roles. |

### Operations

| Table                | Purpose                                                                                                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `events`             | `period_id`, `division_id` nullable, `title`, `slug`, `type`, `description`, `starts_at`, `ends_at`, `location`, `is_online`, `status` (draft/planned/ongoing/completed/cancelled), `is_public`, `pic_member_period_id`, `report_doc_id`. |
| `event_participants` | `event_id`, `member_period_id` (or `applicant_id`), `role`.                                                                                                                                                                               |
| `attendance`         | `event_id`, `subject_type` (member/applicant), `member_period_id`/`applicant_id`, `status` (present/late/excused/absent/online_exception), `checked_in_at`, `recorded_by`, `note`. unique(event, subject).                                |
| `programs`           | `period_id`, `division_id` nullable, `name`, `description`, `status`, `starts_on`, `ends_on`, `pic_member_period_id`.                                                                                                                     |
| `tasks`              | `program_id`, `title`, `description`, `assignee_member_period_id`, `due_at`, `status` (not_started/in_progress/submitted/under_review/revision_required/completed), `priority`.                                                           |
| `task_submissions`   | `task_id`, `submitted_by`, `content`, `file_id`, `submitted_at`, `review_status`, `reviewer_id`, `review_note`, `reviewed_at` (revision history = multiple rows).                                                                         |

### Administration

| Table                              | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `files`                            | Metadata for private storage objects: `bucket`, `path`, `mime_type`, `size_bytes`, `sha256`, `uploaded_by`.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `document_categories`, `documents` | `period_id`, `category_id`, `title`, `description`, `file_id`, `visibility` (public/members/division/restricted), `division_id`.                                                                                                                                                                                                                                                                                                                                                                                         |
| `document_versions`                | History of a document (`version_no`, `file_id`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `document_access`                  | Explicit grants: `document_id`, `role_id`/`profile_id`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `letter_categories`                | `code` (SK, SU, SPm, SPb, SPp, SPn), `numeric_code` (01–06), `name`. Configurable.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `letter_sequences`                 | `period_id`/`year`, `category_id`, `last_number`; unique(year, category). Annual reset = new row per year. Incremented atomically (`UPDATE … RETURNING`) inside the issue transaction.                                                                                                                                                                                                                                                                                                                                   |
| `letter_templates`                 | `category_id`, `name`, `body` (with placeholders).                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `letters`                          | `direction` (outgoing/incoming), `category_id`, `subject`, `body`, `recipient`/`sender`, `status` (draft/pending_approval/approved/rejected/issued/archived), `issued_number` **nullable until issued**, `issued_year`, `sequence_no`, `approved_by/at`, `signature_status` (unsigned/pending/signed), `file_id`. **UNIQUE(issued_year, category_id, sequence_no)** and unique on `issued_number`. Numbers are assigned only at issuance; numbers of voided letters stay reserved (letter becomes `void`, never reused). |
| `letter_approvals`                 | Approval trail: `letter_id`, `approver_id`, `decision`, `decided_at`, `note`. Never fabricated — rows exist only if the action was performed by the authenticated approver.                                                                                                                                                                                                                                                                                                                                              |

### Finance & inventory

| Table                                     | Purpose                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `budgets`                                 | `period_id`, `division_id`/`program_id`/`event_id` nullable, `name`, `allocated_amount`, `status`.                                                                                                                                                      |
| `financial_categories`                    | `kind` (income/expense), `name`.                                                                                                                                                                                                                        |
| `financial_transactions`                  | `period_id`, `kind`, `category_id`, `amount > 0`, `transaction_date`, `description`, `budget_id`, `receipt_file_id`, `status` (pending/approved/rejected), `recorded_by`, `approved_by`. Corrections via reversing entries, not edits of approved rows. |
| `inventory_categories`, `inventory_items` | `code` unique, `name`, `category_id`, `quantity_total`, `quantity_available`, `condition`, `location`, `acquired_on`.                                                                                                                                   |
| `inventory_transactions`                  | `item_id`, `type` (borrow/return/adjust/damage), `quantity`, `borrower_member_period_id`, `event_id/project_id`, `borrowed_at`, `due_at`, `returned_at`, `condition_on_return`.                                                                         |

### Recruitment

| Table                         | Purpose                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recruitment_batches`         | `period_id`, `name`, `registration_open/close`, `status`.                                                                                                                                                                                                                                                                                                                                   |
| `recruitment_applicants`      | `batch_id`, `profile_id`, `first_choice_division_id`, `second_choice_division_id`, `stage` (registered/interview/trial/exam/decision/accepted/rejected/withdrawn), `decision`, `decision_at`, `decided_by`. **Applicants are not rows in `members` until acceptance**; acceptance creates `members`+`member_periods` in a transaction.                                                      |
| `recruitment_interviews`      | `applicant_id`, `interviewer_id`, `scheduled_at`, `q1_score … q4_score` (each CHECK 1–5), `notes`. Question count/range come from the scoring config, columns can be normalised into `recruitment_interview_scores` if the number of questions becomes configurable.                                                                                                                        |
| `recruitment_scoring_configs` | **Configurable rules** per batch (and optionally per division): `interview_weight` (e.g. 0.20 as currently stated), trial component weights (attendance, assignments, activeness), `exam_weight`, `bonus_points_per_activity` (e.g. 15), `passing_grade` per division, `absence_penalty` model, **all nullable until finalised**. No default weights are invented beyond the interview 20%. |
| `recruitment_evaluations`     | `applicant_id`, `component` (trial_attendance/trial_assignment/trial_activeness/exam/bonus), `score`, `note`, `evaluated_by`. Final score is **computed by a pure function from config + rows**, stored as snapshot at decision time.                                                                                                                                                       |

### Projects & knowledge

| Table                                  | Purpose                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `projects`                             | `period_id`, `name`, `slug`, `description`, `status`, `division_id` (lead), `repo_url`.                             |
| `project_divisions`, `project_members` | many-to-many; `project_members(project_id, member_period_id, role)`.                                                |
| `project_milestones`                   | `project_id`, `title`, `due_on`, `status`, `progress`.                                                              |
| `project_files`                        | link to `files`.                                                                                                    |
| `knowledge_articles`                   | `title`, `slug`, `category`, `body_md`, `tags text[]`, `visibility`, `author_id`, full-text `tsvector` + GIN index. |

### Public content, system

| Table                   | Purpose                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `news_articles`         | `title`, `slug`, `category`, `excerpt`, `body`, `cover_file_id`, `is_featured`, `status`, `published_at`.                                                     |
| `achievements`          | `title`, `level`, `rank`, `event_name`, `achieved_on`, `division_id`, `description`, `period_id`.                                                             |
| `notifications`         | `user_id`, `type`, `title`, `body`, `link`, `read_at`.                                                                                                        |
| `audit_logs`            | `actor_id`, `action`, `entity_type`, `entity_id`, `before jsonb`, `after jsonb`, `ip`, `user_agent`, `created_at`. **Append-only** (no UPDATE/DELETE grants). |
| `organization_settings` | key/value (jsonb) incl. contact info, social links, recruitment toggles.                                                                                      |

## 3. Indexing guidelines

- FK columns indexed; composite indexes on `(period_id, status)` for events/programs/transactions.
- Partial unique index: one `is_current` period.
- Unique: `profiles.nim`, `divisions.slug`, `letters.issued_number`, `(letters.issued_year, category_id, sequence_no)`, `inventory_items.code`.
- GIN FTS on `knowledge_articles`, `documents.title`.

## 4. Row-Level Security strategy

- Helper SQL functions (SECURITY DEFINER, stable): `has_permission(key)`, `current_member_period()`, `is_division_coordinator(division_id)`.
- Default deny. Policies per table keyed to permission + ownership + division scope.
- Public site reads only through views/policies exposing `status = 'published'` rows (and only safe columns).
- Service-role key used only in server-only code for admin jobs (never in the browser).

## 5. Migration plan

`supabase/migrations/` ordered files: `0001_identity`, `0002_org_periods`, `0003_operations`, `0004_admin_docs_letters`,
`0005_finance_inventory`, `0006_recruitment`, `0007_projects_knowledge`, `0008_public_content`, `0009_audit_notifications`,
`0010_rls_policies`, plus `seed.sql` (roles, permissions, 4 initial divisions, letter categories).
Each migration reviewed before apply; a local Supabase (Docker) or a throwaway DB is required for testing (**not available in the current environment yet**).
