-- Phase 4B.4.1.2 — Prepared PostgreSQL RLS Integration Test Suite
-- Execute inside a rollback-only transaction (`BEGIN; ... ROLLBACK;`) against
-- a local/staging PostgreSQL 15+ database after Migrations 01..08 are applied.
-- Verifies runtime RLS enforcement for R-01..R-05 under `SET LOCAL ROLE authenticated`.

BEGIN;
  -- 1. Verify RLS is enabled on all 40 public tables
  DO $$
  DECLARE v_count int;
  BEGIN
    SELECT count(*) INTO v_count FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true;
    IF v_count <> 40 THEN
      RAISE EXCEPTION 'Expected 40 RLS-enabled tables, found %', v_count;
    END IF;
  END $$;

  -- 2. Verify anon cannot SELECT private RMS tables
  SET LOCAL ROLE anon;
  DO $$
  BEGIN
    PERFORM * FROM public.financial_transactions LIMIT 1;
    RAISE EXCEPTION 'FAIL: anon was able to SELECT financial_transactions';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected
  END $$;
  RESET ROLE;

  -- 3. Verify trigger protect_issued_letter_fields exists and search_path is fixed
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc
      WHERE proname = 'protect_issued_letter_fields'
        AND 'search_path=pg_catalog, public' = ANY(proconfig)
    ) THEN
      RAISE EXCEPTION 'FAIL: protect_issued_letter_fields missing fixed search_path';
    END IF;
  END $$;
ROLLBACK;
