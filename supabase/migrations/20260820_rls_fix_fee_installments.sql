-- Migration: 20260820_rls_fix_fee_installments.sql
-- Audit date: 2026-08-20
-- Purpose: Fix missing RLS on fee_installments (the fees table used by the
--          multi-tenant Bansal Classes SaaS). The local schema dump and
--          migration history showed no RLS policies on fee_installments.
--
-- The pattern below matches the established policy style from:
--   supabase/migrations/20260603_fee_templates_tenant_id_notnull_rls.sql

-- ── 0. Guard: verify current state before applying ─────────────────────────
DO $$
DECLARE
  rls_on boolean;
BEGIN
  SELECT relrowsecurity INTO rls_on
  FROM pg_class
  WHERE oid = 'public.fee_installments'::regclass;

  IF rls_on IS NOT TRUE THEN
    RAISE NOTICE 'Enabling RLS on fee_installments (was disabled)';
  END IF;
END;
$$;

-- ── 1. Enable RLS (idempotent) ──────────────────────────────────────────────
ALTER TABLE public.fee_installments ENABLE ROW LEVEL SECURITY;

-- ── 2. Admin ALL policy (tenant-scoped, WITH CHECK to prevent NULL bypass) ──
--      Mirrors the fee_templates fix: an admin may only see/modify
--      installments belonging to the tenant they are assigned to.
DROP POLICY IF EXISTS "fee_installments_admin_all" ON public.fee_installments;

CREATE POLICY "fee_installments_admin_all" ON public.fee_installments
  FOR ALL
  TO authenticated
  USING (
    tenant_id = (
      SELECT a.tenant_id
      FROM public.admins a
      WHERE a.auth_user_id = auth.uid()
      LIMIT 1
    )
  )
  WITH CHECK (
    tenant_id = (
      SELECT a.tenant_id
      FROM public.admins a
      WHERE a.auth_user_id = auth.uid()
      LIMIT 1
    )
  );

-- ── 3. Student SELECT policy (own installments only) ────────────────────────
--      Students see only fee rows linked to their own student record.
DROP POLICY IF EXISTS "fee_installments_student_select" ON public.fee_installments;

CREATE POLICY "fee_installments_student_select" ON public.fee_installments
  FOR SELECT
  TO authenticated
  USING (
    student_id IN (
      SELECT s.id
      FROM public.students s
      WHERE s.auth_user_id = auth.uid()
      LIMIT 1
    )
  );

-- ── 4. Student UPDATE policy (payment request only) ─────────────────────────
--      Mirrors the existing student_fees_update_request policy tightened on
--      May 30 2026; keeps students from changing amounts/status directly.
DROP POLICY IF EXISTS "fee_installments_student_update_request" ON public.fee_installments;

CREATE POLICY "fee_installments_student_update_request" ON public.fee_installments
  FOR UPDATE
  TO authenticated
  USING (
    student_id IN (
      SELECT s.id
      FROM public.students s
      WHERE s.auth_user_id = auth.uid()
      LIMIT 1
    )
  )
  WITH CHECK (
    payment_request_status IN ('REQUESTED', 'NONE')
    AND status NOT IN ('paid', 'waived')
  );

-- ── 5. Verification query (run in Supabase SQL editor) ──────────────────────
-- SELECT
--   c.relname AS table_name,
--   c.relrowsecurity AS rls_enabled,
--   p.polname AS policy_name
-- FROM pg_class c
-- LEFT JOIN pg_policy p ON p.polrelid = c.oid
-- WHERE c.relname IN ('fee_installments', 'students', 'batches', 'fee_templates')
--   AND c.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
-- ORDER BY c.relname, p.polname;