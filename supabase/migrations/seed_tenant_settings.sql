-- ============================================================
-- Seed the initial tenant_settings row if none exists.
-- This row is required — without it, Settings page cannot save.
-- Run this ONCE in Supabase SQL Editor.
-- Safe to run multiple times (DO NOTHING on conflict).
-- ============================================================

INSERT INTO tenant_settings (
  name,
  slug,
  primary_color,
  secondary_color,
  feature_timetable,
  feature_exams,
  feature_resources,
  feature_announcements,
  feature_attendance,
  feature_fees,
  maintenance_mode,
  landing_page_enabled,
  landing_hero_cta_text,
  marquee_enabled,
  admission_open,
  allow_student_self_register,
  results_visibility,
  timezone,
  fee_currency,
  fee_currency_symbol,
  working_days
)
SELECT
  'My Institute',
  'my-institute',
  '#01696f',
  '#059669',
  true, true, true, true, true, true,
  false,
  true,
  'Student Login',
  false,
  false,
  false,
  'students-only',
  'Asia/Kolkata',
  'INR',
  '₹',
  ARRAY['Mon','Tue','Wed','Thu','Fri','Sat']
WHERE NOT EXISTS (SELECT 1 FROM tenant_settings);
