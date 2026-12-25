# Rollback & Recovery Plan — Staging

## 1. Application Rollback (Next.js)
1. Revert the deployment in the hosting provider (Vercel / container registry) to the previous verified build artifact.
2. Verify `GET /` and `GET /login` return HTTP `200`.

## 2. Database Rollback Strategy (Migrations 0015 & 0016)
> **Rule:** Never run `supabase db reset` on staging or production. Use targeted forward-fix or surgical rollback SQL after taking a point-in-time snapshot.

- **To disable Migration `0016` audit triggers if an unexpected trigger error occurs:**
  ```sql
  DROP TRIGGER IF EXISTS trg_audit_events ON public.events;
  DROP TRIGGER IF EXISTS trg_audit_attendance_records ON public.attendance_records;
  DROP TRIGGER IF EXISTS trg_audit_tasks ON public.tasks;
  DROP TRIGGER IF EXISTS trg_audit_projects ON public.projects;
  DROP TRIGGER IF EXISTS trg_audit_knowledge_articles ON public.knowledge_articles;
  ```
- **To pause Public Recruitment registration immediately (fail-closed):**
  ```sql
  UPDATE public.recruitment_batches SET status = 'closed' WHERE status = 'open';
  ```
- **Point-in-Time Recovery (PITR) / Daily Backup:**
  Before applying any future migration to staging/production, verify a fresh Supabase backup snapshot exists in the Supabase Dashboard.
