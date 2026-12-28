-- Stops the database from inventing student emails and guessing institutes.
-- Deploy the matching app version first, then run this once in Supabase → SQL Editor.
-- Safe to run again. It deletes no students and no logins.

BEGIN;

-- 1. This rule gave every student without an email the address "<code>@bansal.internal"
DROP TRIGGER IF EXISTS trg_auto_set_login_email ON public.students;
DROP FUNCTION IF EXISTS public.fn_auto_set_login_email();

-- 2. Clear those invented addresses where no login uses them. A student who does sign in with one
--    keeps it until an admin sends their login to a real address from Accounts.
UPDATE public.students SET login_email = NULL
WHERE login_email LIKE '%@bansal.internal' AND auth_user_id IS NULL;

-- 3. Rows saved without an institute used to get whichever one was found first. Use the signed-in
--    user's own; guess only while there is a single institute. Otherwise it stays empty, and tables
--    that require an institute refuse the row instead of filing it under the wrong one.
CREATE OR REPLACE FUNCTION public.auto_assign_tenant_id() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := COALESCE(
      public.current_tenant_id(),
      (SELECT min(t.id::text)::uuid FROM public.tenant_settings t HAVING count(*) = 1)
    );
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;

-- Check: students who sign in with an invented address. They cannot receive email, so send each one
-- a login at their real address from Accounts. No rows means there is nothing to do.
SELECT name, student_code, login_email FROM public.students
WHERE login_email LIKE '%@bansal.internal' ORDER BY name;
