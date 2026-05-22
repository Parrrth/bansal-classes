-- Migration: Add per-batch admission control columns + create the public VIEW
-- Run once in Supabase SQL Editor → New Query

-- 1. Add admission control columns to the batches table
ALTER TABLE batches
  ADD COLUMN IF NOT EXISTS admission_open       BOOLEAN   NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admission_start_date DATE      DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS admission_end_date   DATE      DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS allow_waitlist       BOOLEAN   NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS admission_notes      TEXT      DEFAULT NULL;

COMMENT ON COLUMN batches.admission_open IS
  'When true, this batch is visible in the public admission enquiry form.';
COMMENT ON COLUMN batches.admission_start_date IS
  'Optional: date from which admissions open for this batch.';
COMMENT ON COLUMN batches.admission_end_date IS
  'Optional: deadline — batch auto-hides from enquiry form after this date.';
COMMENT ON COLUMN batches.allow_waitlist IS
  'If true, enquiries are accepted even when the batch is full (seats_left <= 0).';
COMMENT ON COLUMN batches.admission_notes IS
  'Custom note shown alongside this batch in the enquiry form dropdown.';

-- 2. Add seats_filled computed helper (counts enrolled students per batch)
--    Used by the VIEW below to calculate seats_left.
--    Safe to run even if column already exists.

-- 3. Create (or replace) the admission_open_batches VIEW
--    Used by:
--      - /api/public/open-batches  → feeds the enquiry form batch dropdown
--      - /api/public/enquiry        → validates batch is still open on submit
CREATE OR REPLACE VIEW admission_open_batches AS
SELECT
  b.id,
  b.name,
  b.academic_year,
  b.description,
  b.capacity,
  b.allow_waitlist,
  b.admission_notes,
  b.admission_start_date,
  b.admission_end_date,
  -- seats_left: null when no capacity set (unlimited), else capacity minus enrolled count
  CASE
    WHEN b.capacity IS NULL THEN NULL
    ELSE GREATEST(0, b.capacity - COUNT(s.id))
  END AS seats_left,
  COUNT(s.id) AS enrolled_count
FROM batches b
LEFT JOIN students s ON s.batch_id = b.id
WHERE
  b.is_active = true
  AND b.admission_open = true
  -- auto-hide if past end date
  AND (b.admission_end_date IS NULL OR b.admission_end_date >= CURRENT_DATE)
  -- hide if after start date gate (if set, must be on or after today)
  AND (b.admission_start_date IS NULL OR b.admission_start_date <= CURRENT_DATE)
GROUP BY
  b.id, b.name, b.academic_year, b.description, b.capacity,
  b.allow_waitlist, b.admission_notes, b.admission_start_date, b.admission_end_date;

COMMENT ON VIEW admission_open_batches IS
  'Live view of batches currently accepting admissions. Used by the public enquiry form API.';
