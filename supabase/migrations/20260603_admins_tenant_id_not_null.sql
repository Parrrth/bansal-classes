-- Migration: 20260603_admins_tenant_id_not_null
-- Purpose: Enforce that every admin row (except the platform superadmin sentinel)
--          must have a non-NULL tenant_id going forward.
--
-- !! MANUAL STEP REQUIRED BEFORE APPLYING !!
-- This migration will FAIL if any non-sentinel rows still have tenant_id = NULL.
-- First run this UPDATE in the Supabase SQL editor:
--
--   UPDATE public.admins
--   SET tenant_id = '2998b0f3-ce2a-4237-bda0-d227fb24cc58'
--   WHERE tenant_id IS NULL
--     AND id != '50000000-0000-0000-0000-000000000001';
--
-- The platform superadmin sentinel (id = 50000000-0000-0000-0000-000000000001)
-- intentionally keeps tenant_id = NULL. All other rows must have a tenant.
-- After patching, apply this migration via: supabase db push

-- Step 1: CHECK constraint — NULL allowed ONLY for the sentinel superadmin row.
ALTER TABLE public.admins
  ADD CONSTRAINT admins_tenant_id_required
  CHECK (
    id = '50000000-0000-0000-0000-000000000001'::uuid
    OR tenant_id IS NOT NULL
  );

-- Step 2: Index to speed up tenant_id-based lookups used by every write route.
CREATE INDEX IF NOT EXISTS admins_tenant_id_idx
  ON public.admins (tenant_id)
  WHERE tenant_id IS NOT NULL;

-- Step 3: Column comment for future developers.
COMMENT ON COLUMN public.admins.tenant_id IS
  'The tenant this admin manages. Must be non-NULL for all admins except the '
  'platform superadmin sentinel (id = 50000000-0000-0000-0000-000000000001).';
