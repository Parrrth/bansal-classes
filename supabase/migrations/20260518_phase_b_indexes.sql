-- =============================================================================
-- Phase B — Database Performance & Index Audit
-- Migration: 20260518_phase_b_indexes.sql
--
-- NOTE: CONCURRENTLY removed — Supabase SQL editor wraps executions in an
-- implicit transaction block, which is incompatible with CONCURRENTLY.
-- Safe to run as-is: IF NOT EXISTS guard makes every statement idempotent.
--
-- Strategy:
--   • IF NOT EXISTS on every index → idempotent, safe to re-run anytime
--   • Composite indexes ordered by selectivity (most selective column first)
--   • Partial indexes for the two hottest filtered query paths
--   • FK backing indexes for every FK column Postgres won't auto-index
--
-- FIX (2026-05-18): exam_results does not exist. The actual marks table is
-- named 'marks' with columns: exam_id, student_id, subject_id, marks_obtained.
-- All three exam-related indexes below now target the correct table name.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. ATTENDANCE — highest-read table across the entire app
-- ---------------------------------------------------------------------------

-- Used by: admin daily attendance view, student portal attendance summary
-- Query pattern: WHERE student_id = $1 ORDER BY date DESC
CREATE INDEX IF NOT EXISTS idx_attendance_student_date
  ON attendance (student_id, date DESC);

-- Used by: admin batch-level attendance overview, bulk export
-- Query pattern: WHERE batch_id = $1 AND date BETWEEN $2 AND $3
CREATE INDEX IF NOT EXISTS idx_attendance_batch_date
  ON attendance (batch_id, date DESC);

-- ---------------------------------------------------------------------------
-- 2. MARKS — joined on every student exam page load
--    (table is 'marks', not 'exam_results')
-- ---------------------------------------------------------------------------

-- Used by: student exam history, admin marks entry (check-if-exists)
-- Query pattern: WHERE exam_id = $1 AND student_id = $2
-- onConflict key in app code: 'exam_id,student_id,subject_id'
CREATE INDEX IF NOT EXISTS idx_marks_exam_student
  ON marks (exam_id, student_id);

-- ---------------------------------------------------------------------------
-- 3. EXAMS — admin exam list + upcoming exams feed
-- ---------------------------------------------------------------------------

-- Used by: admin manage-exams page, student upcoming-exams API route
-- Query pattern: WHERE batch_id = $1 ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_exams_batch_created
  ON exams (batch_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. FEES — fee dashboard, pending dues alerts
-- ---------------------------------------------------------------------------

-- Used by: admin fee dashboard, student fee status page
-- Query pattern: WHERE student_id = $1 AND status = $2
CREATE INDEX IF NOT EXISTS idx_fees_student_status
  ON fees (student_id, status);

-- Partial index: ultra-hot path for pending dues (most common fee query)
CREATE INDEX IF NOT EXISTS idx_fees_student_pending
  ON fees (student_id)
  WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- 5. STUDENTS — every admin list page + RLS policy hot path
-- ---------------------------------------------------------------------------

-- Used by: admin student list (batch view), RLS policy filter
-- Query pattern: WHERE batch_id = $1 AND is_active = $2
CREATE INDEX IF NOT EXISTS idx_students_batch_active
  ON students (batch_id, is_active);

-- Partial index: active-students-in-batch is the single most frequent RLS path
CREATE INDEX IF NOT EXISTS idx_students_batch_active_only
  ON students (batch_id)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- 6. FK BACKING INDEXES — Postgres does NOT auto-index FK columns on child tables
--    Without these, every FK join triggers a sequential scan
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_attendance_batch_id
  ON attendance (batch_id);

-- marks: back all three FK columns independently
CREATE INDEX IF NOT EXISTS idx_marks_exam_id
  ON marks (exam_id);

CREATE INDEX IF NOT EXISTS idx_marks_student_id
  ON marks (student_id);

CREATE INDEX IF NOT EXISTS idx_marks_subject_id
  ON marks (subject_id);

CREATE INDEX IF NOT EXISTS idx_fees_batch_id
  ON fees (batch_id);

-- ---------------------------------------------------------------------------
-- 7. AUDIT LOGS — pre-wired for Phase C filterable dashboard
-- ---------------------------------------------------------------------------

-- Filter by actor + date range
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created
  ON audit_logs (actor_admin_id, created_at DESC);

-- Filter by action type + date range
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
  ON audit_logs (action_type, created_at DESC);

-- ---------------------------------------------------------------------------
-- 8. URGENT ANNOUNCEMENTS — partial index for page-load banner query
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_announcements_active_expiry
  ON urgent_announcements (is_active, expires_at)
  WHERE is_active = true;

-- =============================================================================
-- SUMMARY — 16 indexes
-- =============================================================================
-- Table                   Index                             Type
-- ──────────────────────────────────────────────────────────────────────────
-- attendance              idx_attendance_student_date       Composite
-- attendance              idx_attendance_batch_date         Composite
-- attendance              idx_attendance_batch_id           FK backing
-- marks                   idx_marks_exam_student            Composite
-- marks                   idx_marks_exam_id                 FK backing
-- marks                   idx_marks_student_id              FK backing
-- marks                   idx_marks_subject_id              FK backing
-- exams                   idx_exams_batch_created           Composite
-- fees                    idx_fees_student_status           Composite
-- fees                    idx_fees_student_pending          Partial
-- fees                    idx_fees_batch_id                 FK backing
-- students                idx_students_batch_active         Composite
-- students                idx_students_batch_active_only    Partial
-- audit_logs              idx_audit_logs_actor_created      Composite
-- audit_logs              idx_audit_logs_action_created     Composite
-- urgent_announcements    idx_announcements_active_expiry   Partial
-- =============================================================================
