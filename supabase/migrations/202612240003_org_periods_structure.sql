-- Phase 4B.3 Migration 03: Organization, Periods & Structure (6 tables)
-- Tables: organization_periods, divisions, members, org_positions, member_periods, organization_settings

CREATE TABLE public.organization_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'archived')),
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);

CREATE UNIQUE INDEX uq_organization_periods_single_current
  ON public.organization_periods (is_current)
  WHERE is_current = true;

CREATE TRIGGER trg_organization_periods_updated_at
  BEFORE UPDATE ON public.organization_periods
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  responsibilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  expertise jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_divisions_sort_order ON public.divisions(sort_order);

CREATE TRIGGER trg_divisions_updated_at
  BEFORE UPDATE ON public.divisions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Complete deferred FKs on user_roles
ALTER TABLE public.user_roles
  ADD CONSTRAINT fk_user_roles_period FOREIGN KEY (period_id) REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_user_roles_division FOREIGN KEY (division_id) REFERENCES public.divisions(id) ON DELETE RESTRICT;

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  member_no text NOT NULL UNIQUE,
  joined_period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'alumni', 'inactive', 'resigned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.org_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  code text NOT NULL,
  title text NOT NULL,
  parent_position_id uuid REFERENCES public.org_positions(id) ON DELETE RESTRICT,
  division_id uuid REFERENCES public.divisions(id) ON DELETE RESTRICT,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, code),
  CHECK (parent_position_id IS DISTINCT FROM id)
);

CREATE INDEX idx_org_positions_period_order ON public.org_positions(period_id, sort_order);

CREATE TRIGGER trg_org_positions_updated_at
  BEFORE UPDATE ON public.org_positions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.member_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  division_id uuid NOT NULL REFERENCES public.divisions(id) ON DELETE RESTRICT,
  position_id uuid REFERENCES public.org_positions(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'alumni', 'inactive', 'resigned')),
  started_on date,
  ended_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (member_id, period_id, position_id)
);

CREATE INDEX idx_member_periods_period_division ON public.member_periods(period_id, division_id);

CREATE TRIGGER trg_member_periods_updated_at
  BEFORE UPDATE ON public.member_periods
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.organization_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_organization_settings_updated_at
  BEFORE UPDATE ON public.organization_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
