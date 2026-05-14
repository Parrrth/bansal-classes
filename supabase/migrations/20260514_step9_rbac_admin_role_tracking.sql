-- ============================================================
-- Step 9 Migration: RBAC — admin role-change tracking
-- Run once against your Supabase project via:
--   supabase db push   OR   the Supabase SQL editor
-- ============================================================

-- 1. Add role-change audit columns
ALTER TABLE public.admins
  ADD COLUMN IF NOT EXISTS last_role_changed_at  timestamptz,
  ADD COLUMN IF NOT EXISTS last_role_changed_by  uuid
    REFERENCES public.admins(id) ON DELETE SET NULL;

-- 2. Index for actor-based audit queries
CREATE INDEX IF NOT EXISTS admins_last_role_changed_by_idx
  ON public.admins (last_role_changed_by)
  WHERE last_role_changed_by IS NOT NULL;

-- 3. Enforce permissions column is never null (default empty object)
ALTER TABLE public.admins
  ALTER COLUMN permissions SET DEFAULT '{}'::jsonb;

UPDATE public.admins
  SET permissions = '{}'::jsonb
  WHERE permissions IS NULL;

ALTER TABLE public.admins
  ALTER COLUMN permissions SET NOT NULL;

-- 4. Check constraint: reject unknown role strings at DB level
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admins_role_check'
      AND conrelid = 'public.admins'::regclass
  ) THEN
    ALTER TABLE public.admins
      ADD CONSTRAINT admins_role_check
        CHECK (role IN ('superadmin','owner_admin','content_admin','ops_admin','read_only'));
  END IF;
END;
$$;

-- 5. Column comments for future devs
COMMENT ON COLUMN public.admins.last_role_changed_at
  IS 'Timestamp of the most recent role or permissions change. Written by the RBAC API route.';

COMMENT ON COLUMN public.admins.last_role_changed_by
  IS 'FK → admins.id: the admin actor who last changed this row''s role/permissions.';

COMMENT ON COLUMN public.admins.permissions
  IS 'JSONB override map. Keys are PermissionKey strings. true = grant beyond role default, false = revoke.';
