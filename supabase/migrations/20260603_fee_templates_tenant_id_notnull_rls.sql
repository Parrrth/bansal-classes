-- Migration: 20260603_fee_templates_tenant_id_notnull_rls.sql
-- Confirmed issue: fee_templates.tenant_id was nullable (only nullable tenant_id in schema audit)
-- Confirmed issue: RLS ALL policy had with_check: null — USING clause was reused for INSERT/UPDATE
-- A NULL tenant_id value could bypass the IN (...) RLS check.
-- Fix: enforce NOT NULL at column level + add explicit WITH CHECK on the policy.

-- Step 1: Ensure any existing NULL tenant_id rows are handled before adding NOT NULL.
-- (Table has 0 rows per audit, but guard against edge cases.)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM fee_templates WHERE tenant_id IS NULL LIMIT 1
  ) THEN
    RAISE EXCEPTION
      'fee_templates has rows with NULL tenant_id — resolve before applying NOT NULL constraint';
  END IF;
END;
$$;

-- Step 2: Set tenant_id NOT NULL
ALTER TABLE fee_templates
  ALTER COLUMN tenant_id SET NOT NULL;

-- Step 3: Replace the ALL policy with one that has an explicit WITH CHECK
-- Drop the old policy by its confirmed name from the schema audit.
DROP POLICY IF EXISTS "Admins manage their tenant fee templates" ON fee_templates;

-- Create replacement with explicit USING and WITH CHECK both scoped to admin's tenant.
CREATE POLICY "fee_templates_admin_all" ON fee_templates
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (
      SELECT a.tenant_id
      FROM admins a
      WHERE a.auth_user_id = auth.uid()
      LIMIT 1
    )
  )
  WITH CHECK (
    tenant_id = (
      SELECT a.tenant_id
      FROM admins a
      WHERE a.auth_user_id = auth.uid()
      LIMIT 1
    )
  );
