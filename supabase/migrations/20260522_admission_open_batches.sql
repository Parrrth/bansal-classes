-- Run this once in your Supabase SQL editor (Dashboard → SQL Editor → New Query)
-- Adds three new columns to tenant_settings for the smart admission system.

ALTER TABLE tenant_settings
  ADD COLUMN IF NOT EXISTS admission_open_batches jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS admission_deadline      date   DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS admission_note          text   DEFAULT NULL;

UPDATE tenant_settings
SET admission_open_batches = '[]'::jsonb
WHERE admission_open_batches IS NULL;

COMMENT ON COLUMN tenant_settings.admission_open_batches IS
  'Array of batch IDs (uuid strings) for which admissions are open. Empty = all visible batches shown.';
COMMENT ON COLUMN tenant_settings.admission_deadline IS
  'Optional cut-off date — form hides automatically after this date even if admission_open = true.';
COMMENT ON COLUMN tenant_settings.admission_note IS
  'Custom note displayed inside the admission enquiry form modal (e.g. seat info, last date).';
