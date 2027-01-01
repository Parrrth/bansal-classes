-- Lists who may read or change what in the database. Paste into Supabase → SQL Editor and run.
-- It only reads the rules, never anyone's data, and changes nothing.

SELECT 'rule' AS kind, c.relname AS name,
       CASE WHEN p.polpermissive THEN 'allows ' ELSE 'limits ' END
         || CASE p.polcmd WHEN 'r' THEN 'read' WHEN 'a' THEN 'add' WHEN 'w' THEN 'change' WHEN 'd' THEN 'delete' ELSE 'everything' END AS what,
       (SELECT string_agg(CASE WHEN o = 0 THEN 'everyone' ELSE pg_get_userbyid(o) END, ', ') FROM unnest(p.polroles) o) AS who,
       concat_ws(' | saving: ', pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid)) AS condition
FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
WHERE c.relnamespace IN ('public'::regnamespace, 'storage'::regnamespace) AND p.polname <> 'tenant_isolation'
UNION ALL
SELECT 'function', f.oid::regprocedure::text, 'runs with full rights',
       CASE WHEN has_function_privilege('anon', f.oid, 'EXECUTE') THEN 'everyone' ELSE 'signed in' END, NULL
FROM pg_proc f
WHERE f.pronamespace = 'public'::regnamespace AND f.prosecdef AND f.prorettype <> 'trigger'::regtype
  AND has_function_privilege('authenticated', f.oid, 'EXECUTE')
ORDER BY 1, 2, 3;
