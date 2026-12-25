-- ============================================================================
-- Migration 0016: Atomic Audit Trail Triggers for Direct RMS Table Mutations
-- Phase 4D Completion — Local Only (DO NOT PUSH TO STAGING WITHOUT APPROVAL)
--
-- Tables covered:
--   - public.events
--   - public.attendance_records
--   - public.tasks
--   - public.projects
--   - public.knowledge_articles
--
-- Security design:
--   - Actor identity strictly from auth.uid() (never client-supplied).
--   - Skips audit insert only when auth.uid() IS NULL (system migrations/seeds).
--   - SECURITY DEFINER with fixed search_path = pg_catalog, pg_temp.
--   - EXECUTE revoked from PUBLIC, anon, authenticated, service_role.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.log_rms_table_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id  uuid;
  v_entity_id uuid;
  v_action    text;
  v_before    jsonb;
  v_after     jsonb;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_entity_id := NEW.id;
    v_action := TG_TABLE_NAME || '.created';
    v_before := NULL;
    v_after := pg_catalog.to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    v_entity_id := NEW.id;
    v_action := TG_TABLE_NAME || '.updated';
    v_before := pg_catalog.to_jsonb(OLD);
    v_after := pg_catalog.to_jsonb(NEW);
  ELSIF TG_OP = 'DELETE' THEN
    v_entity_id := OLD.id;
    v_action := TG_TABLE_NAME || '.deleted';
    v_before := pg_catalog.to_jsonb(OLD);
    v_after := NULL;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (v_actor_id, v_action, TG_TABLE_NAME, v_entity_id, v_before, v_after);

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.log_rms_table_mutation()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_audit_events ON public.events;
CREATE TRIGGER trg_audit_events
  AFTER INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();

DROP TRIGGER IF EXISTS trg_audit_attendance_records ON public.attendance_records;
CREATE TRIGGER trg_audit_attendance_records
  AFTER INSERT OR UPDATE OR DELETE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();

DROP TRIGGER IF EXISTS trg_audit_tasks ON public.tasks;
CREATE TRIGGER trg_audit_tasks
  AFTER INSERT OR UPDATE OR DELETE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();

DROP TRIGGER IF EXISTS trg_audit_projects ON public.projects;
CREATE TRIGGER trg_audit_projects
  AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();

DROP TRIGGER IF EXISTS trg_audit_knowledge_articles ON public.knowledge_articles;
CREATE TRIGGER trg_audit_knowledge_articles
  AFTER INSERT OR UPDATE OR DELETE ON public.knowledge_articles
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();
