-- ============================================================
-- BANSAL CLASSES — SEED.SQL
-- Full QA seed for all tables. Safe to re-run (uses DO blocks
-- with conflict guards). Does NOT create auth.users — those
-- must be created via Supabase Dashboard > Auth > Add User,
-- then linked using the UPDATE statements at the bottom.
--
-- PASSWORD for all test accounts: TestPass123!
-- ============================================================

-- ─── STEP 1: TENANT SETTINGS ─────────────────────────────────
INSERT INTO public.tenant_settings (
  id, name, slug, tagline,
  primary_color, secondary_color, accent_color,
  address, phone, email, website,
  footer_text, about_text,
  academic_year, timezone,
  feature_attendance, feature_exams, feature_fees,
  feature_timetable, feature_resources, feature_announcements,
  admission_open, admission_form_url,
  landing_hero_title, landing_hero_subtitle, landing_hero_cta_text,
  student_login_message, marquee_enabled, marquee_text,
  onboarding_completed, onboarding_step,
  seo_title, seo_description,
  date_format, fee_currency, fee_currency_symbol,
  results_visibility, maintenance_mode
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Bansal Classes', 'bansal',
  'Excellence in Education Since 1991',
  '#01696f', '#059669', '#0d9488',
  'Plot 12, Sector 7, Kota, Rajasthan 324005',
  '+91-744-2500100',
  'info@bansalclasses.com',
  'https://bansalclasses.com',
  '© 2026 Bansal Classes. All rights reserved.',
  'Bansal Classes is Kota''s premier coaching institute for JEE Advanced, JEE Main, and NEET preparation. Founded in 1991, we have produced hundreds of IIT toppers.',
  '2025-26', 'Asia/Kolkata',
  true, true, true, true, true, true,
  true, 'https://bansalclasses.com/apply',
  'Bansal Classes', 'Kota''s #1 Coaching Institute for JEE & NEET', 'Student Portal',
  'Welcome back! Your success journey continues here.', true,
  '🎉 Admissions open for JEE 2026 batch — Limited seats!  |  📢 JEE Advanced results: 47 selections this year!',
  true, 5,
  'Bansal Classes — JEE & NEET Coaching Kota',
  'Top coaching institute in Kota for JEE Advanced, JEE Main and NEET. Enroll now.',
  'DD/MM/YYYY', 'INR', '₹',
  'students-only', false
) ON CONFLICT (id) DO NOTHING;


-- ─── STEP 2: SUBJECTS ────────────────────────────────────────
INSERT INTO public.subjects (id, name, code, is_active, description) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Physics',     'PHY', true, 'Mechanics, Electrostatics, Optics, Modern Physics'),
  ('10000000-0000-0000-0000-000000000002', 'Chemistry',   'CHE', true, 'Organic, Inorganic, Physical Chemistry'),
  ('10000000-0000-0000-0000-000000000003', 'Mathematics',  'MAT', true, 'Calculus, Algebra, Coordinate Geometry, P&C'),
  ('10000000-0000-0000-0000-000000000004', 'Biology',     'BIO', true, 'Botany, Zoology — for NEET track'),
  ('10000000-0000-0000-0000-000000000005', 'English',     'ENG', false, 'Communication skills — currently inactive')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 3: BATCHES ─────────────────────────────────────────
INSERT INTO public.batches (id, name, academic_year, description, capacity, is_active, subject) VALUES
  ('20000000-0000-0000-0000-000000000001', 'JEE-A (Pinnacle)', '2025-26', 'Top ranker batch — JEE Advanced track', 60, true,  'Physics, Chemistry, Mathematics'),
  ('20000000-0000-0000-0000-000000000002', 'JEE-B (Accelerate)','2025-26', 'JEE Main focus batch',                  80, true,  'Physics, Chemistry, Mathematics'),
  ('20000000-0000-0000-0000-000000000003', 'NEET-1 (Ascent)',   '2025-26', 'NEET flagship batch',                   60, true,  'Physics, Chemistry, Biology'),
  ('20000000-0000-0000-0000-000000000004', 'Foundation XI',     '2025-26', 'Class XI foundation batch',             50, true,  'Physics, Chemistry, Mathematics'),
  ('20000000-0000-0000-0000-000000000005', 'Dropper Special',   '2025-26', 'Repeat year intensive batch',           40, true,  'Physics, Chemistry, Mathematics'),
  ('20000000-0000-0000-0000-000000000006', 'ARCHIVE-2024',      '2024-25', 'Previous year archived batch',          70, false, 'Physics, Chemistry, Mathematics')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 4: GUARDIANS ───────────────────────────────────────
INSERT INTO public.guardians (id, full_name, phone_whatsapp, email, relation) VALUES
  ('30000000-0000-0000-0000-000000000001', 'Ramesh Kumar Sharma', '+91-9876543210', 'ramesh.sharma@gmail.com', 'Father'),
  ('30000000-0000-0000-0000-000000000002', 'Sunita Verma',        '+91-9876543211', 'sunita.verma@gmail.com',  'Mother'),
  ('30000000-0000-0000-0000-000000000003', 'Anil Gupta',          '+91-9876543212', NULL,                     'Father'),
  ('30000000-0000-0000-0000-000000000004', 'Priya Mehta',         '+91-9876543213', 'priya.mehta@gmail.com',  'Mother'),
  ('30000000-0000-0000-0000-000000000005', 'Vikram Singh',        '+91-9876543214', NULL,                     'Father')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 5: STUDENTS (auth_user_id left NULL — fill after creating auth users) ──
INSERT INTO public.students (
  id, name, student_code, login_email,
  class_level, stream, batch_id, guardian_id,
  school_name, admission_date, is_active,
  roll_number, dob, phone, gender, address,
  is_login_enabled, must_change_password, account_status
) VALUES
  (
    '40000000-0000-0000-0000-000000000001',
    'Arjun Sharma', 'BC2526001', 'arjun.sharma@student.bansalclasses.com',
    11, 'JEE', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
    'St. Paul''s Sr. Sec. School', '2025-07-01', true,
    'JA-001', '2008-03-15', '+91-9988776655', 'Male', 'Kota, Rajasthan',
    true, false, 'ACTIVE'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    'Priya Verma', 'BC2526002', 'priya.verma@student.bansalclasses.com',
    11, 'JEE', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002',
    'DAV Public School', '2025-07-01', true,
    'JA-002', '2008-06-22', '+91-9988776656', 'Female', 'Jaipur, Rajasthan',
    true, false, 'ACTIVE'
  ),
  (
    '40000000-0000-0000-0000-000000000003',
    'Rohit Gupta', 'BC2526003', 'rohit.gupta@student.bansalclasses.com',
    12, 'JEE', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003',
    'Kendriya Vidyalaya', '2025-07-01', true,
    'JB-001', '2007-11-10', '+91-9988776657', 'Male', 'Ajmer, Rajasthan',
    true, false, 'ACTIVE'
  ),
  (
    '40000000-0000-0000-0000-000000000004',
    'Sneha Mehta', 'BC2526004', 'sneha.mehta@student.bansalclasses.com',
    12, 'NEET', '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004',
    'MPS Sr. Sec. School', '2025-07-05', true,
    'NE-001', '2007-09-01', '+91-9988776658', 'Female', 'Udaipur, Rajasthan',
    true, false, 'ACTIVE'
  ),
  (
    '40000000-0000-0000-0000-000000000005',
    'Dev Singh', 'BC2526005', 'dev.singh@student.bansalclasses.com',
    12, 'JEE', '20000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000005',
    NULL, '2025-07-10', true,
    'DS-001', '2007-05-20', '+91-9988776659', 'Male', 'Kota, Rajasthan',
    true, false, 'ACTIVE'
  ),
  (
    '40000000-0000-0000-0000-000000000006',
    'Kavya Nair', 'BC2526006', 'kavya.nair@student.bansalclasses.com',
    11, 'NEET', '20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001',
    'Narayana School', '2025-07-01', false,
    'NE-002', '2008-01-30', '+91-9988776660', 'Female', 'Kochi, Kerala',
    false, false, 'INACTIVE'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 6: ADMINS (auth_user_id left NULL — fill after creating auth users) ────
INSERT INTO public.admins (
  id, name, email, role, is_active, tenant_id, permissions
) VALUES
  (
    '50000000-0000-0000-0000-000000000001',
    'Platform Superadmin', 'superadmin@bansalclasses.com',
    'superadmin', true, NULL,
    '{"all": true}'::jsonb
  ),
  (
    '50000000-0000-0000-0000-000000000002',
    'Vikash Bansal', 'admin@bansalclasses.com',
    'owner_admin', true, '00000000-0000-0000-0000-000000000001',
    '{"manage_students": true, "manage_fees": true, "manage_exams": true, "manage_announcements": true, "manage_cms": true, "manage_settings": true}'::jsonb
  ),
  (
    '50000000-0000-0000-0000-000000000003',
    'Meena Sharma', 'content@bansalclasses.com',
    'content_admin', true, '00000000-0000-0000-0000-000000000001',
    '{"manage_announcements": true, "manage_cms": true}'::jsonb
  ),
  (
    '50000000-0000-0000-0000-000000000004',
    'Rahul Ops', 'ops@bansalclasses.com',
    'ops_admin', true, '00000000-0000-0000-0000-000000000001',
    '{"manage_students": true, "manage_fees": true, "manage_attendance": true}'::jsonb
  ),
  (
    '50000000-0000-0000-0000-000000000005',
    'Observer Read', 'readonly@bansalclasses.com',
    'read_only', true, '00000000-0000-0000-0000-000000000001',
    '{}'::jsonb
  ),
  (
    '50000000-0000-0000-0000-000000000006',
    'Suspended Admin', 'suspended@bansalclasses.com',
    'content_admin', false, '00000000-0000-0000-0000-000000000001',
    '{}'::jsonb
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 7: ANNOUNCEMENTS ───────────────────────────────────
INSERT INTO public.announcements (
  id, title, body, priority, target_role,
  is_marquee, is_pinned, is_draft,
  publish_at, expires_at, created_by
) VALUES
  (
    '60000000-0000-0000-0000-000000000001',
    'JEE Advanced 2025 Results 🎉',
    '47 students from Bansal Classes qualified JEE Advanced 2025. Congratulations to all! Special felicitation ceremony on 25th June.',
    10, 'all', true, true, false,
    now() - interval '2 days', null,
    '50000000-0000-0000-0000-000000000002'
  ),
  (
    '60000000-0000-0000-0000-000000000002',
    'Holiday Notice — Eid-ul-Adha',
    'Institute will remain closed on 17th June 2025 for Eid-ul-Adha. Classes will resume on 18th June as per regular schedule.',
    5, 'all', false, false, false,
    now() - interval '5 days', now() + interval '10 days',
    '50000000-0000-0000-0000-000000000002'
  ),
  (
    '60000000-0000-0000-0000-000000000003',
    'Fee Reminder — Q2 Installment Due',
    'Second installment of 2025-26 fees is due on 30th June. Please clear dues to avoid late fee penalty.',
    8, 'students', false, true, false,
    now() - interval '1 day', now() + interval '20 days',
    '50000000-0000-0000-0000-000000000004'
  ),
  (
    '60000000-0000-0000-0000-000000000004',
    'DRAFT: New Batch Schedule (Do Not Publish)',
    'This is a draft announcement not yet visible to students.',
    3, 'all', false, false, true,
    now() + interval '7 days', null,
    '50000000-0000-0000-0000-000000000003'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 8: URGENT ANNOUNCEMENTS ────────────────────────────
INSERT INTO public.urgent_announcements (
  id, title, body, severity, target,
  is_active, is_dismissible, expires_at, created_by
) VALUES
  (
    '61000000-0000-0000-0000-000000000001',
    'Admissions Open — JEE 2026 Batch',
    'Limited seats available for JEE Advanced 2026 batch. Enroll before 30th June to avail early bird discount.',
    'info', 'all', true, true,
    now() + interval '30 days',
    '50000000-0000-0000-0000-000000000002'
  ),
  (
    '61000000-0000-0000-0000-000000000002',
    'System Maintenance Tonight',
    'Portal will be under maintenance from 11 PM to 2 AM IST. Please download study material beforehand.',
    'warning', 'students', true, true,
    now() + interval '1 day',
    '50000000-0000-0000-0000-000000000002'
  ),
  (
    '61000000-0000-0000-0000-000000000003',
    'EXPIRED: Old Notice',
    'This banner is expired and should not be visible to anyone.',
    'critical', 'all', true, false,
    now() - interval '1 day',
    '50000000-0000-0000-0000-000000000002'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 9: EXAMS ───────────────────────────────────────────
INSERT INTO public.exams (
  id, name, batch_id, date, max_marks, type, description,
  duration_mins, results_published, created_by
) VALUES
  (
    '70000000-0000-0000-0000-000000000001',
    'Unit Test 1 — Mechanics',
    '20000000-0000-0000-0000-000000000001',
    '2025-08-05', 180, 'Unit Test',
    'Kinematics + Newton''s Laws + Work Energy Theorem',
    180, true, '50000000-0000-0000-0000-000000000002'
  ),
  (
    '70000000-0000-0000-0000-000000000002',
    'Minor Test 1',
    '20000000-0000-0000-0000-000000000001',
    '2025-09-15', 300, 'Minor',
    'Full syllabus minor — all three subjects',
    180, false, '50000000-0000-0000-0000-000000000002'
  ),
  (
    '70000000-0000-0000-0000-000000000003',
    'NEET Mock 1',
    '20000000-0000-0000-0000-000000000003',
    '2025-08-20', 720, 'Mock',
    'Full NEET pattern mock test',
    200, true, '50000000-0000-0000-0000-000000000002'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 10: EXAM_SUBJECTS ──────────────────────────────────
INSERT INTO public.exam_subjects (id, exam_id, subject_id, max_marks) VALUES
  ('71000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 180),
  ('71000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 100),
  ('71000000-0000-0000-0000-000000000003', '70000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 100),
  ('71000000-0000-0000-0000-000000000004', '70000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', 100),
  ('71000000-0000-0000-0000-000000000005', '70000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 180),
  ('71000000-0000-0000-0000-000000000006', '70000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 180),
  ('71000000-0000-0000-0000-000000000007', '70000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 360)
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 11: MARKS (only for published exams) ───────────────
INSERT INTO public.marks (id, student_id, exam_id, subject_id, marks_obtained, is_absent, entered_by) VALUES
  ('80000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 162, false, '50000000-0000-0000-0000-000000000002'),
  ('80000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 147, false, '50000000-0000-0000-0000-000000000002'),
  ('80000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', '70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 0,   true,  '50000000-0000-0000-0000-000000000002')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 12: ATTENDANCE (last 7 days for students 1 & 2) ─────
DO $$
DECLARE d date;
BEGIN
  FOR d IN SELECT generate_series(
    current_date - interval '7 days',
    current_date - interval '1 day',
    interval '1 day')::date
  LOOP
    INSERT INTO public.attendance
      (student_id, date, status, lecture_slot, batch_id, subject)
    VALUES
      ('40000000-0000-0000-0000-000000000001', d, 'present', 'morning',
       '20000000-0000-0000-0000-000000000001', 'Physics'),
      ('40000000-0000-0000-0000-000000000001', d, 'present', 'afternoon',
       '20000000-0000-0000-0000-000000000001', 'Mathematics'),
      ('40000000-0000-0000-0000-000000000002', d,
       CASE WHEN extract(dow FROM d) = 3 THEN 'absent' ELSE 'present' END,
       'morning', '20000000-0000-0000-0000-000000000001', 'Physics')
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;


-- ─── STEP 13: FEE INSTALLMENTS ───────────────────────────────
INSERT INTO public.fee_installments (
  id, student_id, installment_no, label, due_date, amount, status, payment_request_status
) VALUES
  ('90000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 1, 'Registration Fee', '2025-07-01', 5000,  'PAID',   'NONE'),
  ('90000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 2, 'Q1 Tuition Fee',   '2025-07-15', 25000, 'PAID',   'NONE'),
  ('90000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 3, 'Q2 Tuition Fee',   '2025-10-15', 25000, 'UNPAID', 'NONE'),
  ('90000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', 4, 'Q3 Tuition Fee',   '2026-01-15', 25000, 'UNPAID', 'NONE'),
  ('90000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000002', 1, 'Registration Fee', '2025-07-01', 5000,  'PAID',   'NONE'),
  ('90000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000002', 2, 'Q1 Tuition Fee',   '2025-07-15', 25000, 'UNPAID', 'REQUESTED'),
  ('90000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000003', 1, 'Registration Fee', '2025-07-01', 5000,  'PAID',   'NONE'),
  ('90000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000003', 2, 'Q1 Tuition Fee',   '2025-07-15', 25000, 'UNPAID', 'NONE')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 14: TIMETABLE ──────────────────────────────────────
INSERT INTO public.timetables (id, batch_id, day_of_week, start_time, end_time, subject, faculty_name, room, is_active) VALUES
  ('a0000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Mon', '07:00', '09:00', 'Physics',     'Mr. V. K. Sharma',   'Room 101', true),
  ('a0000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Mon', '09:30', '11:30', 'Mathematics', 'Mr. R. L. Tiwari',   'Room 102', true),
  ('a0000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'Mon', '14:00', '16:00', 'Chemistry',   'Mr. P. K. Gupta',    'Room 103', true),
  ('a0000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', 'Tue', '07:00', '09:00', 'Mathematics', 'Mr. R. L. Tiwari',   'Room 102', true),
  ('a0000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', 'Tue', '09:30', '11:30', 'Physics',     'Mr. V. K. Sharma',   'Room 101', true),
  ('a0000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000001', 'Wed', '07:00', '09:00', 'Chemistry',   'Mr. P. K. Gupta',    'Room 103', true),
  ('a0000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000002', 'Mon', '10:00', '12:00', 'Physics',     'Ms. A. Trivedi',     'Room 201', true),
  ('a0000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000002', 'Wed', '10:00', '12:00', 'Chemistry',   'Mr. S. Agarwal',     'Room 202', true),
  ('a0000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000003', 'Mon', '08:00', '10:00', 'Biology',     'Dr. S. Patel',       'Room 301', true),
  ('a0000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000003', 'Thu', '08:00', '10:00', 'Physics',     'Mr. V. K. Sharma',   'Room 101', true)
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 15: RESOURCE FOLDERS ───────────────────────────────
INSERT INTO public.resource_folders (id, name, type, batch_id) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'General Study Material', 'general', NULL),
  ('b0000000-0000-0000-0000-000000000002', 'JEE-A Physics Notes',   'batch',   '20000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000003', 'JEE-A Chemistry Notes', 'batch',   '20000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000004', 'NEET Biology Notes',    'batch',   '20000000-0000-0000-0000-000000000003')
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 16: AUDIT LOGS (sample history) ────────────────────
INSERT INTO public.audit_logs (
  id, actor_admin_id, actor_type, action_type,
  target_type, target_id, target_label, metadata, tenant_id
) VALUES
  (
    'c0000000-0000-0000-0000-000000000001',
    '50000000-0000-0000-0000-000000000001', 'superadmin', 'admin_created',
    'admin', '50000000-0000-0000-0000-000000000002', 'Vikash Bansal',
    '{"role": "owner_admin", "email": "admin@bansalclasses.com"}'::jsonb,
    '00000000-0000-0000-0000-000000000001'
  ),
  (
    'c0000000-0000-0000-0000-000000000002',
    '50000000-0000-0000-0000-000000000002', 'admin', 'student_created',
    'student', '40000000-0000-0000-0000-000000000001', 'Arjun Sharma',
    '{"student_code": "BC2526001", "batch": "JEE-A (Pinnacle)"}'::jsonb,
    '00000000-0000-0000-0000-000000000001'
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    '50000000-0000-0000-0000-000000000002', 'admin', 'banner_published',
    'urgent_announcement', '61000000-0000-0000-0000-000000000001', 'Admissions Open banner',
    '{"severity": "info", "target": "all"}'::jsonb,
    '00000000-0000-0000-0000-000000000001'
  ),
  (
    'c0000000-0000-0000-0000-000000000004',
    '50000000-0000-0000-0000-000000000001', 'superadmin', 'admin_suspended',
    'admin', '50000000-0000-0000-0000-000000000006', 'Suspended Admin',
    '{"reason": "Inactivity for 60+ days"}'::jsonb,
    '00000000-0000-0000-0000-000000000001'
  ),
  (
    'c0000000-0000-0000-0000-000000000005',
    '50000000-0000-0000-0000-000000000002', 'admin', 'branding_updated',
    'tenant_settings', '00000000-0000-0000-0000-000000000001', 'Bansal Classes branding',
    '{"field": "primary_color", "old": "#000000", "new": "#01696f"}'::jsonb,
    '00000000-0000-0000-0000-000000000001'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 17: GRIEVANCES ─────────────────────────────────────
INSERT INTO public.grievances (id, student_id, category, subject, description, status) VALUES
  (
    'd0000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000001',
    'attendance', 'Attendance Marked Wrong on 10th Aug',
    'I was present on 10th August in the Physics lecture but it shows absent in the portal.',
    'open'
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    '40000000-0000-0000-0000-000000000002',
    'fee', 'Payment Not Reflected',
    'I paid Q2 fee via NEFT on 14th June but portal still shows UNPAID.',
    'in_review'
  )
ON CONFLICT (id) DO NOTHING;


-- ─── STEP 18: LINK AUTH USERS ────────────────────────────────
-- Run AFTER creating auth users in Supabase Dashboard > Auth > Users
-- Replace <REAL_UUID> with actual UUIDs from the Auth panel.
--
-- UPDATE public.admins  SET auth_user_id = '<REAL_UUID>' WHERE email = 'superadmin@bansalclasses.com';
-- UPDATE public.admins  SET auth_user_id = '<REAL_UUID>' WHERE email = 'admin@bansalclasses.com';
-- UPDATE public.admins  SET auth_user_id = '<REAL_UUID>' WHERE email = 'content@bansalclasses.com';
-- UPDATE public.admins  SET auth_user_id = '<REAL_UUID>' WHERE email = 'ops@bansalclasses.com';
-- UPDATE public.admins  SET auth_user_id = '<REAL_UUID>' WHERE email = 'readonly@bansalclasses.com';
-- UPDATE public.students SET auth_user_id = '<REAL_UUID>' WHERE student_code = 'BC2526001';
-- UPDATE public.students SET auth_user_id = '<REAL_UUID>' WHERE student_code = 'BC2526002';
-- UPDATE public.students SET auth_user_id = '<REAL_UUID>' WHERE student_code = 'BC2526003';
-- UPDATE public.students SET auth_user_id = '<REAL_UUID>' WHERE student_code = 'BC2526004';
-- UPDATE public.students SET auth_user_id = '<REAL_UUID>' WHERE student_code = 'BC2526005';

-- ─── SEED COMPLETE ────────────────────────────────────────────
