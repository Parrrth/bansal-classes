import os, pathlib
out = pathlib.Path('output')
out.mkdir(exist_ok=True)

# ============================================================
# FILE 1: supabase/migrations/001_phase2_rls.sql
# ============================================================
rls_sql = '''-- ============================================================
-- Phase 2 RLS Migration
-- Run this in Supabase SQL Editor
-- ============================================================

-- ── HELPER FUNCTION (safe, non-recursive admin check) ──────
CREATE OR REPLACE FUNCTION public.is_admin_user(_uid uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_user_id = _uid AND role = \'admin\'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_student_id(_uid uuid)
RETURNS uuid LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT id FROM public.students WHERE auth_user_id = _uid LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role(_uid uuid)
RETURNS text LANGUAGE sql SECURITY DEFINER STABLE AS $$
  SELECT role FROM public.users WHERE auth_user_id = _uid LIMIT 1;
$$;

-- ── STUDENTS ───────────────────────────────────────────────
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_students" ON public.students;
DROP POLICY IF EXISTS "student_own_record" ON public.students;
CREATE POLICY "admin_all_students" ON public.students
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "student_own_record" ON public.students
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

-- ── BATCHES ────────────────────────────────────────────────
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_batches" ON public.batches;
DROP POLICY IF EXISTS "authenticated_read_batches" ON public.batches;
CREATE POLICY "admin_all_batches" ON public.batches
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_batches" ON public.batches
  FOR SELECT TO authenticated
  USING (true);

-- ── ATTENDANCE ─────────────────────────────────────────────
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_attendance" ON public.attendance;
DROP POLICY IF EXISTS "student_own_attendance" ON public.attendance;
CREATE POLICY "admin_all_attendance" ON public.attendance
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "student_own_attendance" ON public.attendance
  FOR SELECT TO authenticated
  USING (student_id = public.get_my_student_id(auth.uid()));

-- ── FEE_INSTALLMENTS ───────────────────────────────────────
ALTER TABLE public.fee_installments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_fee_installments" ON public.fee_installments;
DROP POLICY IF EXISTS "student_own_fee_installments" ON public.fee_installments;
CREATE POLICY "admin_all_fee_installments" ON public.fee_installments
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "student_own_fee_installments" ON public.fee_installments
  FOR SELECT TO authenticated
  USING (student_id = public.get_my_student_id(auth.uid()));

-- ── EXAMS ──────────────────────────────────────────────────
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_exams" ON public.exams;
DROP POLICY IF EXISTS "student_read_exams" ON public.exams;
CREATE POLICY "admin_all_exams" ON public.exams
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "student_read_exams" ON public.exams
  FOR SELECT TO authenticated
  USING (true);

-- ── MARKS ──────────────────────────────────────────────────
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_marks" ON public.marks;
DROP POLICY IF EXISTS "student_own_marks" ON public.marks;
CREATE POLICY "admin_all_marks" ON public.marks
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "student_own_marks" ON public.marks
  FOR SELECT TO authenticated
  USING (student_id = public.get_my_student_id(auth.uid()));

-- ── EXAM_SUBJECTS ──────────────────────────────────────────
ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_exam_subjects" ON public.exam_subjects;
DROP POLICY IF EXISTS "authenticated_read_exam_subjects" ON public.exam_subjects;
CREATE POLICY "admin_all_exam_subjects" ON public.exam_subjects
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_exam_subjects" ON public.exam_subjects
  FOR SELECT TO authenticated
  USING (true);

-- ── SUBJECTS ───────────────────────────────────────────────
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_subjects" ON public.subjects;
DROP POLICY IF EXISTS "authenticated_read_subjects" ON public.subjects;
CREATE POLICY "admin_all_subjects" ON public.subjects
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_subjects" ON public.subjects
  FOR SELECT TO authenticated
  USING (true);

-- ── TIMETABLES ─────────────────────────────────────────────
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_timetables" ON public.timetables;
DROP POLICY IF EXISTS "authenticated_read_timetables" ON public.timetables;
CREATE POLICY "admin_all_timetables" ON public.timetables
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_timetables" ON public.timetables
  FOR SELECT TO authenticated
  USING (is_active = true);

-- ── RESOURCES ──────────────────────────────────────────────
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_resources" ON public.resources;
DROP POLICY IF EXISTS "authenticated_read_resources" ON public.resources;
CREATE POLICY "admin_all_resources" ON public.resources
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_resources" ON public.resources
  FOR SELECT TO authenticated
  USING (true);

-- ── GUARDIANS ──────────────────────────────────────────────
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_guardians" ON public.guardians;
CREATE POLICY "admin_all_guardians" ON public.guardians
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));

-- ── TENANT_SETTINGS ────────────────────────────────────────
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_update_tenant_settings" ON public.tenant_settings;
DROP POLICY IF EXISTS "public_read_tenant_settings" ON public.tenant_settings;
CREATE POLICY "admin_update_tenant_settings" ON public.tenant_settings
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "public_read_tenant_settings" ON public.tenant_settings
  FOR SELECT TO anon, authenticated
  USING (true);

-- ── ANNOUNCEMENTS ──────────────────────────────────────────
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin_all_announcements" ON public.announcements;
DROP POLICY IF EXISTS "authenticated_read_announcements" ON public.announcements;
CREATE POLICY "admin_all_announcements" ON public.announcements
  FOR ALL TO authenticated
  USING (public.is_admin_user(auth.uid()))
  WITH CHECK (public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING (
    (expires_at IS NULL OR expires_at > now())
    AND (publish_at IS NULL OR publish_at <= now())
  );

-- ── STORAGE BUCKETS ────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
  VALUES (\'logos\', \'logos\', true)
  ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
  VALUES (\'resources\', \'resources\', false)
  ON CONFLICT (id) DO NOTHING;

-- Storage policies for logos bucket
DROP POLICY IF EXISTS "admin_upload_logos" ON storage.objects;
DROP POLICY IF EXISTS "public_read_logos" ON storage.objects;
CREATE POLICY "admin_upload_logos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = \'logos\' AND public.is_admin_user(auth.uid()));
CREATE POLICY "admin_delete_logos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = \'logos\' AND public.is_admin_user(auth.uid()));
CREATE POLICY "public_read_logos" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = \'logos\');

-- Storage policies for resources bucket
DROP POLICY IF EXISTS "admin_manage_resources_storage" ON storage.objects;
DROP POLICY IF EXISTS "authenticated_read_resources_storage" ON storage.objects;
CREATE POLICY "admin_manage_resources_storage" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = \'resources\' AND public.is_admin_user(auth.uid()))
  WITH CHECK (bucket_id = \'resources\' AND public.is_admin_user(auth.uid()));
CREATE POLICY "authenticated_read_resources_storage" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = \'resources\');
'''
(out / '001_phase2_rls.sql').write_text(rls_sql)
print('001_phase2_rls.sql done')