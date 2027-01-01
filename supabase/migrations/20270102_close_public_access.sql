-- Closes every table to people who are not signed in, and gives old rows without an institute their owner.
-- Run once in Supabase → SQL Editor, before or after deploying. Safe to run again. It deletes nothing.
--
-- Why: the website's public key is visible in every browser. With it, anyone could ask the database
-- directly for any table whose older rules allow "everyone". The website never needs that: public pages
-- and the application form go through the app's server.

BEGIN;

-- 1. No table access without signing in, now and for tables added later
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES    FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;

-- 2. Old rows without an institute
UPDATE public.announcement_reads r SET tenant_id = s.tenant_id
FROM public.students s WHERE s.id = r.student_id AND r.tenant_id IS NULL;

UPDATE public.audit_logs l SET tenant_id = a.tenant_id
FROM public.admins a WHERE a.id = l.actor_admin_id AND l.tenant_id IS NULL;

--    No admin on the row: if it is older than the second institute, it can only be the first one's
UPDATE public.audit_logs l SET tenant_id = (SELECT id FROM public.tenant_settings ORDER BY created_at LIMIT 1)
WHERE l.tenant_id IS NULL
  AND l.created_at < COALESCE((SELECT created_at FROM public.tenant_settings ORDER BY created_at OFFSET 1 LIMIT 1), 'infinity');

COMMIT;

-- Check: all three should be 0
SELECT
  (SELECT count(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'v', 'm', 'p')
     AND has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE')) AS tables_open_to_everyone,
  (SELECT count(*) FROM public.announcement_reads WHERE tenant_id IS NULL) AS reads_without_institute,
  (SELECT count(*) FROM public.audit_logs WHERE tenant_id IS NULL) AS log_rows_without_institute;
