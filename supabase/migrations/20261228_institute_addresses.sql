-- Institute web addresses (xyz.yoursite.com) and per-institute student codes.
-- Deploy the matching app version first, then run this once in Supabase → SQL Editor.
-- Safe to run again. It deletes no data. If it reports a duplicate, nothing is changed.

BEGIN;

-- 1. Two institutes can never share a web address
CREATE UNIQUE INDEX IF NOT EXISTS tenant_settings_slug_key ON public.tenant_settings (slug);

-- 2. Student codes only have to be unique inside one institute.
CREATE UNIQUE INDEX IF NOT EXISTS students_tenant_code_key ON public.students (tenant_id, student_code);

--    Remove the older rule, whatever its name, that made a code unique across every institute.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT i.indexrelid::regclass AS index_name, c.conname
    FROM pg_index i
    LEFT JOIN pg_constraint c ON c.conindid = i.indexrelid AND c.contype = 'u'
    WHERE i.indrelid = 'public.students'::regclass AND i.indisunique AND i.indnatts = 1
      AND i.indkey[0] = (SELECT attnum FROM pg_attribute WHERE attrelid = 'public.students'::regclass AND attname = 'student_code')
  LOOP
    IF r.conname IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.students DROP CONSTRAINT %I', r.conname);
    ELSE
      EXECUTE format('DROP INDEX %s', r.index_name);
    END IF;
  END LOOP;
END $$;

COMMIT;

-- Check: one row per institute, oldest (main) first. "slug" is its web address name.
SELECT name, slug, created_at FROM public.tenant_settings ORDER BY created_at;
