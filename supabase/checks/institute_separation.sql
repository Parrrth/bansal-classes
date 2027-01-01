-- Is every institute's data really separate? Paste into Supabase → SQL Editor and run, as often as you like.
-- It only reads and changes nothing. "problems" should be 0 on every line.

DROP TABLE IF EXISTS pg_temp.separation;
CREATE TEMP TABLE separation (check_name text, problems bigint);

DO $$
DECLARE
  r record;
  n bigint;
  tables int := 0;
  links int := 0;
BEGIN
  -- Rows that belong to no institute
  FOR r IN
    SELECT c.relname FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' ORDER BY 1
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I WHERE tenant_id IS NULL', r.relname) INTO n;
    tables := tables + 1;
    IF n > 0 THEN INSERT INTO separation VALUES (r.relname || ': rows without an institute', n); END IF;
  END LOOP;

  -- Rows that point at another institute's row, such as a student in someone else's batch
  FOR r IN
    SELECT c.conrelid::regclass AS child, c.confrelid::regclass AS parent, ca.attname AS col, pa.attname AS key
    FROM pg_constraint c
    JOIN pg_attribute ca ON ca.attrelid = c.conrelid  AND ca.attnum = c.conkey[1]
    JOIN pg_attribute pa ON pa.attrelid = c.confrelid AND pa.attnum = c.confkey[1]
    WHERE c.contype = 'f' AND cardinality(c.conkey) = 1 AND c.connamespace = 'public'::regnamespace
      AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.conrelid  AND x.attname = 'tenant_id' AND NOT x.attisdropped)
      AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.confrelid AND x.attname = 'tenant_id' AND NOT x.attisdropped)
  LOOP
    EXECUTE format('SELECT count(*) FROM %s c JOIN %s p ON p.%I = c.%I WHERE p.tenant_id <> c.tenant_id', r.child, r.parent, r.key, r.col) INTO n;
    links := links + 1;
    IF n > 0 THEN INSERT INTO separation VALUES (format('%s.%s points into another institute', r.child, r.col), n); END IF;
  END LOOP;

  INSERT INTO separation VALUES (format('Looked at %s tables and %s links between them', tables, links), 0);
END $$;

-- Tables whose protection is missing. Signed-in people could then see other institutes.
INSERT INTO separation
SELECT c.relname || ': separation rule is missing or off', 1
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
  AND (c.relname = 'tenant_settings' OR EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped))
  AND NOT (c.relrowsecurity AND EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'tenant_isolation'));

-- Tables that someone who is not signed in could read or change. Our website never needs that.
INSERT INTO separation
SELECT c.relname || ': open to people who are not signed in', 1
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
  AND (has_table_privilege('anon', c.oid, 'SELECT') OR has_table_privilege('anon', c.oid, 'INSERT')
       OR has_table_privilege('anon', c.oid, 'UPDATE') OR has_table_privilege('anon', c.oid, 'DELETE'))
  AND (NOT c.relrowsecurity OR EXISTS (
    SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polpermissive
      AND (0 = ANY (p.polroles) OR 'anon'::regrole = ANY (p.polroles))
      AND COALESCE(pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid), 'true') !~ 'auth\.|current_tenant_id'));

SELECT check_name, problems FROM separation ORDER BY problems DESC, check_name;
