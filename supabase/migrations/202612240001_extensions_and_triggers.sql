-- Phase 4B.3 Migration 01: Extensions & Timestamp Trigger Helper
-- Target: PostgreSQL 15+ (Supabase Staging)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Defense-in-depth: ensure untrusted roles cannot create objects in schema public (PG 15+ default)
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
