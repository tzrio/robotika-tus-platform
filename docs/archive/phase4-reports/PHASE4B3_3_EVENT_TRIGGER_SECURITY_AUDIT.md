# Phase 4B.3.3 — Supabase Event Trigger Security Audit (`rls_auto_enable` / `ensure_rls`)

**Date:** 2026-12-24  
**Project:** `robotika-tus-platform` (`/home/ros2class/robotika-tus-platform`)  
**Mode:** Strictly read-only audit & documentation (no SQL executed, no remote changes, no source code/migration/Git changes)

---

## 1. Origin & Ownership Classification

- **Local Migration Evidence:** `grep -rniE "rls_auto_enable|ensure_rls|EVENT TRIGGER" supabase/migrations/` returned **`NOT_FOUND_IN_LOCAL_MIGRATIONS`**.
- **Classification:**
  - **Supabase-managed objects:** `rls_auto_enable()` and event trigger `ensure_rls` are pre-existing objects provisioned by Supabase's project template, **not** created by our 7 project migrations.
  - **Project-owned objects:** The 40 tables in `public`, `public.set_updated_at()`, and `public.prevent_approved_tx_mutation()`.

---

## 2. PostgreSQL 15 Security Analysis

*(Note: The exact remote `pg_get_functiondef` body was not attached in the prompt; the analysis below is based on PostgreSQL 15 event-trigger semantics and Supabase's standard `rls_auto_enable()` implementation.)*

| Dimension | Finding | Severity |
|---|---|---|
| **Direct invocation by `anon` / `authenticated`** | **Impossible in PostgreSQL 15.** Functions returning `event_trigger` cannot be called via `SELECT` or PostgREST `/rest/v1/rpc/*` — PostgreSQL raises `0A000: event trigger functions can only be called in event triggers`. | **Low / Safe** |
| **DDL trigger surface** | Event triggers fire only on DDL (`CREATE TABLE`). Because `REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated` is enforced (Migration 01), untrusted roles cannot trigger `ensure_rls`. | **Low / Safe** |
| **Dynamic SQL (`object_identity`)** | `pg_event_trigger_ddl_commands().object_identity` is already schema-qualified and identifier-quoted by PostgreSQL internals. Standard Supabase `rls_auto_enable()` filters `schema_name = 'public'` and `object_type = 'table'`, so it does not touch `auth`, `storage`, or other schemas. | **Low / Verify remote body if desired** |
| **`REVOKE EXECUTE FROM PUBLIC`** | Safe in PostgreSQL 15 (event triggers do not require caller `EXECUTE` privilege), **but unnecessary** because `event_trigger`-returning functions are already non-callable directly and `rls_auto_enable()` is Supabase-managed. | **Info** |
| **Remote body verification** | Because the remote `pg_get_functiondef` was not provided in this session, confirm via a read-only query in Supabase SQL Editor that `rls_auto_enable()` filters `schema_name = 'public'` and sets a fixed `search_path`. | **Info** |

---

## 3. Recommendation

**Recommendation:** **`KEEP AS IS`**

- **Remote changes required?** **No.** Do not drop or alter Supabase-managed `ensure_rls` / `rls_auto_enable()`; it acts as a helpful defense-in-depth guardrail ensuring future tables in `public` automatically have RLS enabled.
- **Project discipline:** Keep all project migrations explicitly enabling RLS (as done for all 40 tables in Migration 07) rather than relying solely on the Supabase-managed event trigger.

*(Stopped here as instructed. Awaiting explicit approval before proceeding to Phase 4B.4.)*
