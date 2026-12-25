-- Phase 4B.3 Migration 06: Recruitment (2 tables)
-- Tables: recruitment_batches, recruitment_applicants

CREATE TABLE public.recruitment_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid NOT NULL REFERENCES public.organization_periods(id) ON DELETE RESTRICT,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'announced_not_open' CHECK (status IN ('announced_not_open', 'open', 'closed')),
  scoring_config jsonb NOT NULL DEFAULT '{"interviewWeight":20,"bonusPointsPerActivity":15}'::jsonb,
  passing_grades jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_recruitment_batches_updated_at
  BEFORE UPDATE ON public.recruitment_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.recruitment_applicants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.recruitment_batches(id) ON DELETE RESTRICT,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  full_name text NOT NULL,
  nim text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  study_program text NOT NULL,
  intake_year integer NOT NULL CHECK (intake_year BETWEEN 2015 AND 2100),
  preferred_division_id uuid NOT NULL REFERENCES public.divisions(id) ON DELETE RESTRICT,
  second_choice_division_id uuid REFERENCES public.divisions(id) ON DELETE RESTRICT,
  stage text NOT NULL DEFAULT 'registered' CHECK (
    stage IN ('registered', 'interview', 'trial', 'exam', 'decision', 'accepted', 'rejected', 'withdrawn')
  ),
  interview_scores integer[],
  interview_notes text,
  trial_attendance_score numeric(5,2) CHECK (trial_attendance_score IS NULL OR trial_attendance_score BETWEEN 0 AND 100),
  trial_absence_count integer NOT NULL DEFAULT 0 CHECK (trial_absence_count >= 0),
  trial_online_exception_count integer NOT NULL DEFAULT 0 CHECK (trial_online_exception_count >= 0),
  trial_assignment_score numeric(5,2) CHECK (trial_assignment_score IS NULL OR trial_assignment_score BETWEEN 0 AND 100),
  trial_activeness_score numeric(5,2) CHECK (trial_activeness_score IS NULL OR trial_activeness_score BETWEEN 0 AND 100),
  exam_score numeric(5,2) CHECK (exam_score IS NULL OR exam_score BETWEEN 0 AND 100),
  bonus_points jsonb NOT NULL DEFAULT '[]'::jsonb,
  decision text CHECK (decision IS NULL OR decision IN ('accepted', 'rejected')),
  decided_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  final_score_snapshot numeric(6,2),
  config_snapshot jsonb,
  transferred_member_id uuid REFERENCES public.members(id) ON DELETE RESTRICT,
  registered_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (batch_id, nim),
  CHECK (transferred_member_id IS NULL OR decision = 'accepted'),
  CHECK (transferred_member_id IS NULL OR profile_id IS NOT NULL),
  -- 3-valued-logic-safe PostgreSQL 15+ interview_scores constraint (Phase 4A.4)
  CHECK (
    interview_scores IS NULL OR (
      array_ndims(interview_scores) = 1
      AND array_lower(interview_scores, 1) = 1
      AND array_upper(interview_scores, 1) = 4
      AND cardinality(interview_scores) = 4
      AND interview_scores[1] IS NOT NULL AND interview_scores[1] BETWEEN 1 AND 5
      AND interview_scores[2] IS NOT NULL AND interview_scores[2] BETWEEN 1 AND 5
      AND interview_scores[3] IS NOT NULL AND interview_scores[3] BETWEEN 1 AND 5
      AND interview_scores[4] IS NOT NULL AND interview_scores[4] BETWEEN 1 AND 5
    )
  )
);

CREATE INDEX idx_recruitment_applicants_batch_stage ON public.recruitment_applicants(batch_id, stage);

CREATE TRIGGER trg_recruitment_applicants_updated_at
  BEFORE UPDATE ON public.recruitment_applicants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
