-- ============================================================
-- Settings page migration: add all new tenant_settings columns
-- Run this in Supabase SQL Editor (Dashboard > SQL Editor)
-- Safe to run multiple times — uses IF NOT EXISTS
-- ============================================================

ALTER TABLE tenant_settings
  -- Tab 1: Identity
  ADD COLUMN IF NOT EXISTS about_text          text,
  ADD COLUMN IF NOT EXISTS favicon_url         text,

  -- Tab 2: Branding
  ADD COLUMN IF NOT EXISTS custom_css          text,

  -- Tab 3: Student Portal & Landing
  ADD COLUMN IF NOT EXISTS student_login_message  text,
  ADD COLUMN IF NOT EXISTS student_portal_notice  text,
  ADD COLUMN IF NOT EXISTS marquee_text            text,
  ADD COLUMN IF NOT EXISTS marquee_enabled         boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS admission_open          boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS admission_form_url      text,
  ADD COLUMN IF NOT EXISTS results_visibility      text    DEFAULT 'students-only',
  ADD COLUMN IF NOT EXISTS landing_page_enabled    boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS landing_hero_title      text,
  ADD COLUMN IF NOT EXISTS landing_hero_subtitle   text,
  ADD COLUMN IF NOT EXISTS landing_hero_cta_text   text    DEFAULT 'Student Login',
  ADD COLUMN IF NOT EXISTS landing_features_json   jsonb   DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS testimonials_json       jsonb   DEFAULT '[]'::jsonb,

  -- Tab 4: Contact (these likely exist already — safe to add if not)
  ADD COLUMN IF NOT EXISTS instagram_url       text,
  ADD COLUMN IF NOT EXISTS youtube_url         text,
  ADD COLUMN IF NOT EXISTS facebook_url        text,
  ADD COLUMN IF NOT EXISTS whatsapp_number     text,
  ADD COLUMN IF NOT EXISTS footer_text         text,

  -- Tab 5: Academic
  ADD COLUMN IF NOT EXISTS academic_year               text,
  ADD COLUMN IF NOT EXISTS timezone                    text    DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS working_days                text[]  DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri','Sat'],
  ADD COLUMN IF NOT EXISTS fee_currency                text    DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS fee_currency_symbol         text    DEFAULT '\u20b9',
  ADD COLUMN IF NOT EXISTS allow_student_self_register boolean DEFAULT false,

  -- Tab 6: Feature Flags
  ADD COLUMN IF NOT EXISTS feature_timetable     boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_exams         boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_resources     boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_announcements boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_attendance    boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS feature_fees          boolean DEFAULT true,

  -- Tab 7: System
  ADD COLUMN IF NOT EXISTS maintenance_mode    boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS maintenance_message text,

  -- Timestamps
  ADD COLUMN IF NOT EXISTS updated_at          timestamptz DEFAULT now();

-- ============================================================
-- Supabase Storage bucket for institute assets (logos, favicons)
-- Run this separately in the SQL editor:
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('institute-assets', 'institute-assets', true)
-- ON CONFLICT (id) DO NOTHING;
--
-- CREATE POLICY "Admin can upload institute assets"
-- ON storage.objects FOR INSERT
-- TO authenticated
-- WITH CHECK (
--   bucket_id = 'institute-assets'
--   AND EXISTS (
--     SELECT 1 FROM admins WHERE auth_user_id = auth.uid()
--   )
-- );
--
-- CREATE POLICY "Public can read institute assets"
-- ON storage.objects FOR SELECT
-- TO public
-- USING (bucket_id = 'institute-assets');
