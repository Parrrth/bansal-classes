-- =============================================================================
-- Phase B — Database Performance & Index Audit
-- Migration: 20260518_phase_b_indexes.sql
--
-- Strategy:
--   • All CREATE INDEX use CONCURRENTLY → zero downtime, safe on live DB
--   • IF NOT EXISTS guard on every index → idempotent, safe to re-run
--   • Composite indexes are column-ordered by selectivity (most selective first)
--   • Partial indexes added for the two hottest filtered paths
--   • FK backing indexes added for every FK column that lacked a standalone index
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. ATTENDANCE — highest-read table across the entire app
-- ---------------------------------------------------------------------------

-- Used by: admin daily attendance view, student portal attendance summary
-- Query pattern: WHERE student_id = $1 ORDER BY date DESC
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attendance_student_date
  ON attendance (student_id, date DESC);

-- Used by: admin batch-level attendance overview, bulk export
-- Query pattern: WHERE batch_id = $1 AND date BETWEEN $2 AND $3
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attendance_batch_date
  ON attendance (batch_id, date DESC);

-- ---------------------------------------------------------------------------
-- 2. EXAM RESULTS — joined on every student exam page load
-- ---------------------------------------------------------------------------

-- Used by: student exam history, admin result entry (check-if-exists)
-- Query pattern: WHERE student_id = $1 AND exam_id = $2
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_exam_results_student_exam
  ON exam_results (student_id, exam_id);

-- ---------------------------------------------------------------------------
-- 3. EXAMS — admin exam list + upcoming exams feed
-- ---------------------------------------------------------------------------

-- Used by: admin manage-exams page, student upcoming-exams API route
-- Query pattern: WHERE batch_id = $1 ORDER BY created_at DESC
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_exams_batch_created
  ON exams (batch_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. FEES — fee dashboard, pending dues alerts
-- ---------------------------------------------------------------------------

-- Used by: admin fee dashboard, student fee status page
-- Query pattern: WHERE student_id = $1 AND status = $2
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_fees_student_status
  ON fees (student_id, status);

-- Partial index: ultra-hot path for pending dues (most common fee query)
-- RLS policies and API routes heavily filter on status = 'pending'
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_fees_student_pending
  ON fees (student_id)
  WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- 5. STUDENTS — every admin list page + RLS policy hot path
-- ---------------------------------------------------------------------------

-- Used by: admin student list (batch view), RLS policy filter
-- Query pattern: WHERE batch_id = $1 AND is_active = $2
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_students_batch_active
  ON students (batch_id, is_active);

-- Partial index: 'active students in batch' is the single most frequent
-- RLS path — nearly every admin read touches this
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_students_batch_active_only
  ON students (batch_id)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- 6. FK BACKING INDEXES — Postgres does NOT auto-index FK target columns
--    Without these, every FK join triggers a sequential scan on the child table
-- ---------------------------------------------------------------------------

-- attendance.batch_id → batches (FK child; already covered above by composite,
--   but standalone index ensures planner picks it for JOIN-only queries)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_attendance_batch_id
  ON attendance (batch_id);

-- exam_results.exam_id → exams
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_exam_results_exam_id
  ON exam_results (exam_id);

-- exam_results.student_id → students (standalone for JOIN-only paths)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_exam_results_student_id
  ON exam_results (student_id);

-- fees.batch_id → batches (fee list grouped by batch)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_fees_batch_id
  ON fees (batch_id);

-- exams.batch_id standalone (already covered by composite; belt-and-suspenders)
-- Skipped — composite idx_exams_batch_created covers this planner path.

-- students.batch_id standalone (already covered by composite + partial above)
-- Skipped — composite idx_students_batch_active covers JOIN-only paths.

-- ---------------------------------------------------------------------------
-- 7. AUDIT LOGS — append-only table; reads are admin-dashboard only
--    Index on actor + created_at for the filterable audit dashboard (Phase C)
-- ---------------------------------------------------------------------------

-- Used by: Superadmin audit dashboard — filter by actor, date range
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_actor_created
  ON audit_logs (actor_id, created_at DESC);

-- Used by: Superadmin audit dashboard — filter by action type
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_action_created
  ON audit_logs (action, created_at DESC);

-- ---------------------------------------------------------------------------
-- 8. URGENT ANNOUNCEMENTS — small table but benefits from partial index
--    on is_active for the public banner query (hits on every page load)
-- ---------------------------------------------------------------------------

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_announcements_active_expiry
  ON urgent_announcements (is_active, expires_at)
  WHERE is_active = true;

-- =============================================================================
-- SUMMARY OF INDEXES ADDED
-- =============================================================================
-- Table              Index                                    Type
-- ─────────────────────────────────────────────────────────────────────────
-- attendance         idx_attendance_student_date              Composite
-- attendance         idx_attendance_batch_date                Composite
-- attendance         idx_attendance_batch_id                  FK backing
-- exam_results       idx_exam_results_student_exam            Composite
-- exam_results       idx_exam_results_exam_id                 FK backing
-- exam_results       idx_exam_results_student_id              FK backing
-- exams              idx_exams_batch_created                  Composite
-- fees               idx_fees_student_status                  Composite
-- fees               idx_fees_student_pending                 Partial
-- fees               idx_fees_batch_id                        FK backing
-- students           idx_students_batch_active                Composite
-- students           idx_students_batch_active_only           Partial
-- audit_logs         idx_audit_logs_actor_created             Composite
-- audit_logs         idx_audit_logs_action_created            Composite
-- urgent_announcements idx_announcements_active_expiry        Partial
-- =============================================================================
