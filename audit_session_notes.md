# Bansal Classes — AI Fix Session Rules & Audit SOP

> Attach this file at the start of any new session to restore full context.
> Written: May 29 2026 | Last updated: May 30 2026 | Repo: github.com/Parrrth/bansal-classes | Supabase: mtlsovrvhftdbdbgctik (ap-south-1)


## Session Reset Context

This project is now being audited through Claude.

Previous investigations may contain incorrect assumptions.

All future fixes must be verified directly from:
- Repository code
- Supabase schema
- Runtime behavior

Do not rely solely on historical notes.
---

## 🗂️ Table of Contents
1. [Project Stack](#section-1--project-stack)
2. [Known Architecture](#section-2--known-architecture)
3. [Golden Rules](#golden-rules)
4. [Bugs Fixed So Far](#section-3--bugs-fixed-so-far)
5. [Execution Steps](#section-4--execution-steps)
6. [Page Status Tracker](#page-status-tracker)
7. [API Route Audit](#api-route-audit)
8. [Supabase Connection Rules](#supabase-connection-rules)
9. [Feature Dependency Map](#feature-dependency-map)

---

## SECTION 1 — Project Stack

- **Frontend**: Next.js 16.2.4 (App Router, Turbopack), TypeScript, Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Auth + Storage + RLS)
- **Deployment**: Vercel (auto-deploy from main branch)
- **Repo**: https://github.com/Parrrth/bansal-classes
- **Live URL**: https://bansal-classes-beta.vercel.app
- **Supabase Project ID**: mtlsovrvhftdbdbgctik
- **Tree output** (repo structure reference): /Users/parth/Projects/bansal-classes/tree_output.txt

---

## SECTION 2 — Known Architecture

### Auth Flow
- Supabase Auth handles login
- Students log in via `/portal?tab=student` with email/password
- After login, `StudentContext` fetches from `students` table using `.eq('auth_user_id', user.id)`
- **CRITICAL**: students.auth_user_id must be populated or profile always returns null

### Key Files
| File | Purpose |
|------|---------|
| `context/StudentContext.tsx` | Global student data provider — wraps all student dashboard pages |
| `app/dashboard/student/layout.tsx` | Auth guard + session check for student dashboard |
| `app/dashboard/student/page.tsx` | Main dashboard landing |
| `app/portal/page.tsx` | Student/admin login portal |
| `lib/supabase/client.ts` | Supabase browser client |
| `lib/supabase/server.ts` | Supabase server client |
| `components/admin/ReceiptModal.tsx` | Fee receipt modal — admin-side only currently |
| `components/admin/FeeInstallmentModals.tsx` | Edit/Delete/MarkUnpaid modals — admin-side only currently |
| `app/dashboard/admin/fees/page.tsx` | Admin fees page — the REFERENCE for all P3 student-side features |
| `app/api/admin/` | API routes for admin fee actions (bulk-update, add, edit, delete, etc.) |

### Database Tables (core)
- `students` — main student records (has `auth_user_id`, `login_email`, `batch_id`, `tenant_id`, etc.)
- `fee_installments` — fee installment records linked to student (**NOT** `fees`)
- `marks` — exam mark records linked to student + exam
- `exams` — exam definitions (has `results_published`, `batch_id`, `tenant_id`)
- `attendance` — attendance records linked to student
- `grievances` — student grievances/complaints linked to student
- `auth.users` — Supabase managed auth table (DO NOT modify directly)

### Confirmed RLS Policy Status (verified May 29 2026)

#### `students` table
| Policy | CMD | Condition |
|--------|-----|-----------|
| `student_self_select` | SELECT | `auth_user_id = auth.uid()` ✅ |
| `student_update_own` / `students_update` | UPDATE | `auth_user_id = auth.uid()` ✅ |
| `admin_read_all_students` | SELECT | admin is_active check ✅ |
| `students_admin_all` | ALL | tenant_id via admins ✅ |
| `anon_lookup_login_email_by_code` | SELECT | true (public, for login lookup) ✅ |

#### `attendance` table
- Student SELECT: multiple policies — `students_read_own_attendance`, `attendance_read`, `attendance_student_select`, `student_attendance_read` — all join via `student_id → students.auth_user_id = auth.uid()` ✅

#### `exams` table
- Student SELECT: `exams_student_select` (tenant_id match), `student_exams_read` (batch_id match), `students_read_published_exams` (results_published=true + batch_id match) ✅

#### `fee_installments` table
- Student SELECT: `fee_installments_student_select`, `fees_read`, `student_fees_read`, `students_read_own_fees` — all join via student_id ✅
- Student UPDATE: `student_fees_update_request` (tightened May 30 2026 — WITH CHECK added), `fees_update` ✅

#### `grievances` table
- Student SELECT: `student_grievances_select`, `students_read_own_grievances` ✅
- Student INSERT: `student_grievances_insert`, `students_insert_own_grievances` ✅
- Student ALL: `grievances_student_all` (tenant_id + student_id match) ✅

#### `marks` table
- Student SELECT: `students_read_own_marks` — requires `results_published = true` on the linked exam ✅
- Student SELECT: `marks_read`, `marks_student_select`, `student_marks_read` ✅

**RLS CONCLUSION**: All required student-side policies exist and are correctly scoped. No missing policies as of May 30 2026.

---

## Golden Rules

These rules are **non-negotiable** across the entire codebase. Violation = regression.
Every future fix MUST cross-reference a rule from this section or add a new one.

### R01 — Context Hook Safety
```
NEVER use useStudent() (returns raw student | null with no loading state).
ALWAYS use useStudentContext() which returns { student, loaded, error, reload }.
Gate ALL data fetches and renders behind: if (!loaded) return <Skeleton />
```

### R02 — Fetch Guard Order
```
Order in every useEffect that depends on student:
1. if (!loaded) return          ← context not ready yet
2. if (!student) { setLoading(false); return }  ← no profile, show null-state
3. if (!student.batch_id) { ... }               ← field-level guards last
Never skip step 1 — context loads asynchronously.
```

### R03 — Three Required Render States
```
Every page that uses student data MUST render all three states:
1. LOADING  → <Skeleton /> (animate-pulse bars matching page layout)
2. NULL     → "Student profile not found. Contact your administrator."
3. DATA     → actual content
Silent blank renders (returning null / empty fragment) are FORBIDDEN.
```

### R04 — API Route Auth Pattern
```
Every /api/student/* route MUST:
1. const supabase = createRouteHandlerClient({ cookies })
2. const { data: { session } } = await supabase.auth.getSession()
3. if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
4. Fetch student row scoped to session.user.id via auth_user_id
5. Use student.tenant_id to scope ALL subsequent queries (multi-tenancy)
Never use the admin client in student-facing routes.
```

### R05 — Supabase Query Scoping
```
Every query on tenant-scoped tables MUST include .eq('tenant_id', student.tenant_id)
Do NOT rely solely on RLS — double-scope in code for defense in depth.
Exception: tables with user-level RLS (e.g. students filtered by auth_user_id) — RLS alone is sufficient there.
```

### R06 — Accent Color
```
NEVER hardcode '#059669' or any hex color in component styles.
ALWAYS: const accent = config?.secondary_color ?? '#059669'
Pass accent as prop to sub-components (e.g. ResourceRow) — never re-read config inside children.
```

### R07 — TypeScript Null Narrowing
```
After loading + null guards, narrow the type:
  const s = student  ← now TypeScript knows s is non-null
Use s.field everywhere below — avoids s?.field chains and makes bugs surface at compile time.
```

### R08 — useEffect Dependency Arrays
```
Dependency array for student-gated effects: [loaded, student?.batch_id] or [loaded, student]
Never use [student] alone — student object reference changes on every context render even if data is same.
Pinning to specific fields (student?.batch_id) prevents unnecessary re-fetches.
```

### R09 — Empty State Quality
```
Every empty state (no data returned) MUST have:
1. A relevant emoji or icon
2. A human-readable heading (not "No items found")
3. A supporting sub-text explaining why and what to expect
This is a premium product — empty states are first impressions.
```

### R10 — Error State Quality
```
Every error state MUST:
1. Show the ⚠️ prefix
2. Give a human-readable message (not raw Supabase error codes)
3. Be rendered inline (not as a toast) for data-load failures
4. Use bg-red-50 border-red-200 text-red-700 styling
```

### R11 — API Fetch vs Direct Supabase
```
USE fetch('/api/student/...') when:
  - The query involves storage signed URLs (resources, profile photo)
  - You need server-side logic (filtering, aggregation)
  - The table requires service_role access

USE createClient() directly when:
  - Simple SELECT on RLS-protected table (timetables, announcements, grievances)
  - The student session already scopes the query via RLS
  - No signed URL generation needed

DO NOT mix: never call fetch() AND createClient() for the same data in the same component.
```

### R12 — Loading State Skeleton Design
```
Skeleton bars MUST mirror the actual page layout:
  - List pages (timetable, resources, announcements): h-16 to h-20 bars, 4 bars
  - Card pages (fees, profile): mixed h-24 and h-12 bars
  - Table pages (exams, attendance): h-10 bars × 5-6 rows
Never use a single full-page spinner — it breaks layout stability.
```

---

## SECTION 3 — Bugs Fixed So Far

### Session 1 (Dashboard Not Loading)
- Student dashboard pages returned blank/error
- Root cause: missing null checks and context provider not wrapping pages correctly
- Fix: ensured StudentContext provider present in layout, added loading states

### Session 2 (Build Errors — Merge Conflicts)
- `context/StudentContext.tsx` had raw git merge conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`) committed
- `app/dashboard/student/layout.tsx` had malformed destructure `({  { session } })` instead of `({ data: { session } })`
- Fix: resolve conflict markers, restore correct destructure syntax
- **VERIFIED**: Both files are clean as of May 29 2026

### Session 2 (Profile Not Found — NULL auth_user_id)
- Students exist in DB but `auth_user_id` column was NULL → context query returned empty
- Fix: SQL backfill matching `login_email` to `auth.users.email`
- **VERIFIED**: All 13 students now have `auth_user_id` populated. `missing_auth_id = 0` ✅

### Session 3 (P3 Fees — Badge Bug + RLS Tightening)
- `statusBadge()` in `FeesContent.tsx` was missing `case 'overdue'` — overdue installments rendered with gray badge (not red)
- `case 'pending'` was also missing — showed gray instead of amber
- Summary card showed raw number for `overdue` without `String()` conversion — potential React key/render type error
- `downloading` state was declared and never used (dead code)
- `student_fees_update_request` RLS UPDATE policy had no `WITH CHECK` clause — students could theoretically set `payment_request_status` to any value
- Fix: added `case 'overdue'` (red) and `case 'pending'` (amber) to `statusBadge()`; removed dead `downloading` state; renamed summary card labels for clarity; applied Supabase migration to add `WITH CHECK (payment_request_status IN ('requested', 'none') AND status NOT IN ('paid', 'waived'))`
- **VERIFIED**: Migration applied successfully. Code pushed to main (commit 89e529d).

### Session P3 (Null-Safety Audit — Timetable & Resources)
- `TimetableContent.tsx` used deprecated `useStudent()` hook — no `loaded` guard, could crash if context not ready
- `ResourcesContent.tsx` same issue — plus hardcoded accent color `#059669` instead of using config
- Fix: Both files refactored to use `useStudentContext()`, R01–R03 guards added, R06 accent color fixed, R08 dep arrays corrected
- **Rules Applied**: R01 R02 R03 R06 R08 R09 R10 R11 R12
- **VERIFIED**: Fixes pushed to main (May 30 2026)

---

## SECTION 4 — Execution Steps

### ✅ STEP 1 — Fix Build Errors — COMPLETE
- `context/StudentContext.tsx` — clean, no merge conflicts ✅
- `app/dashboard/student/layout.tsx` — correct destructure ✅

### ✅ STEP 2 — Fix auth_user_id NULL — COMPLETE
- All 13 students have `auth_user_id` populated ✅
- All 13 `login_email` values match `auth.users.email` ✅
- RLS policies confirmed present and correct ✅

---

### 🔄 STEP 3 — Full Student Dashboard Audit — IN PROGRESS (P3 RE-OPENED)

> **Last updated**: May 30 2026
> **NOTE**: P3 was previously marked DONE but has been RE-OPENED. The original fixes addressed badge colors and RLS only. A full feature parity + UX audit against the admin fees page reveals significant missing features. See Section 3.5 — P3 Feature Gap Analysis.

---

#### 3.0 — Objective

Audit every page inside `app/dashboard/student/` to ensure:
1. All pages are null-safe (no crash if `student` is null or loading)
2. All Supabase queries use correct column/table names matching the actual DB schema
3. All data fetching is correctly scoped to the logged-in student (via `student.id`)
4. All loading, empty, and error states are handled gracefully
5. No page exposes data from other students or other tenants
6. All forms validate input and handle submission errors
7. All CRUD operations work end-to-end and refresh the UI correctly
8. **NEW**: Every feature that exists on the admin side (and is relevant to a student) is reflected on the student side with appropriate UX
9. **NEW**: UI/UX is consistent and polished across all pages — no orphaned code, no half-built features

**Definition of completion**: Every page in the checklist below is marked ✅ DONE with no open CRITICAL or HIGH issues.

**Success criteria**:
- Zero console errors on any student dashboard page after login
- Zero 403/406/404 errors in Supabase API logs for student queries
- Every page renders correct data for the logged-in student
- Every page shows a graceful state (skeleton/message) when data is loading or empty
- **NEW**: Student fee receipt is downloadable/printable after payment confirmation
- **NEW**: Payment method is shown on paid installments
- **NEW**: Admin approval note is surfaced to the student where relevant

---

#### 3.1 — Critical Schema Facts (Verified)

These are confirmed DB column names. Do NOT assume old names — always use these:

| Table | Key Columns |
|-------|-------------|
| `students` | `id`, `auth_user_id`, `login_email`, `name`, `batch_id`, `tenant_id`, `roll_number`, `class`, `section`, `status`, `phone`, `guardian_name`, `guardian_phone` |
| `fee_installments` | `id`, `student_id`, `tenant_id`, `installment_no`, `label`, `amount`, `due_date`, `paid_at`, `status`, `payment_request_status`, `payment_request_note`, `rejection_reason`, `notes`, `payment_method`, `approval_note` |
| `exams` | `id`, `tenant_id`, `batch_id`, `title`, `subject`, `exam_date`, `results_published` |
| `marks` | `id`, `exam_id`, `student_id`, `tenant_id`, `marks_obtained`, `max_marks` |
| `attendance` | `id`, `student_id`, `tenant_id`, `date`, `status` |
| `grievances` | `id`, `student_id`, `tenant_id`, `title`, `description`, `status`, `created_at`, `updated_at` |

**⚠️ WARNING**: The fee table is `fee_installments`, NOT `fees`. Any code using `.from('fees')` is broken.
**⚠️ WARNING**: Marks are visible to students ONLY when `exams.results_published = true`. RLS enforces this via `students_read_own_marks` policy. Any query bypassing this will return no data.
**⚠️ WARNING**: fee_installments `paid` column is `paid_at` (timestamp), NOT `paid_date`.
**⚠️ WARNING**: fee_installments has BOTH `payment_request_note` (student-written note when requesting) AND `approval_note` (admin-written note on approval/rejection). The current student SELECT query fetches `payment_request_note` and `rejection_reason` but NOT `payment_method` or `approval_note`. These must be added to the SELECT.

---

#### 3.2 — Page Audit Checklist

Complete set of routable pages (discovered from repo May 29 2026):

```
app/dashboard/student/
├── page.tsx                          ← P1: Dashboard home
├── layout.tsx                        ← Auth guard (already verified ✅)
├── error.tsx                         ← Error boundary (infrastructure)
├── not-found.tsx                     ← 404 handler (infrastructure)
├── _page.tsx                         ← DEAD FILE — delete (duplicate of page.tsx, same SHA)
├── profile/
│   └── page.tsx                      ← P2: Student profile view/edit
├── fees/
│   ├── page.tsx                      ← P3: Fee installments (feature guard wrapper)
│   └── FeesContent.tsx               ← P3: Fee installments (main logic)
├── attendance/
│   └── page.tsx                      ← P4: Attendance records
├── exams/
│   └── page.tsx                      ← P5: Exam schedule / marks results
├── grievances/
│   └── page.tsx                      ← P6: Grievances list + submit form
├── announcements/
│   └── page.tsx                      ← P7: Announcements feed
├── resources/
│   └── page.tsx                      ← P8: Study resources/downloads
├── timetable/
│   └── page.tsx                      ← P9: Class timetable
└── change-password/
    └── page.tsx                      ← P10: Change password form
```

Audit order (P1 first — largest, most data-dense, first page seen after login):

| # | Page | Route | Audit Status | Issues Found | Fixes Applied | Verified |
|---|------|-------|-------------|--------------|---------------|---------|
| P1 | Dashboard Home | `/dashboard/student` | ✅ DONE | None critical | — | May 29 2026 |
| P2 | Profile | `/dashboard/student/profile` | ✅ DONE (photo upload on hold — RLS) | Photo upload: new row violates RLS (HOLD) | — | May 29 2026 |
| P3 | Fees | `/dashboard/student/fees` | 🔄 RE-OPENED | ISSUE-001✅ ISSUE-002✅ ISSUE-003✅ ISSUE-005 ISSUE-006 ISSUE-007 ISSUE-008 ISSUE-009 | Partial — see P3 gap analysis | — |
| P4 | Attendance | `/dashboard/student/attendance` | 🔲 NEXT | — | — | — |
| P5 | Exams | `/dashboard/student/exams` | ✅ PASS | — | — | May 30 2026 |
| P6 | Grievances | `/dashboard/student/grievances` | ✅ PASS | — | — | May 30 2026 |
| P7 | Announcements | `/dashboard/student/announcements` | ✅ PASS | — | — | May 30 2026 |
| P8 | Resources | `/dashboard/student/resources` | ✅ FIXED | R01 R02 R03 R06 R08 R09 R10 R11 | useStudentContext, accent prop | May 30 2026 |
| P9 | Timetable | `/dashboard/student/timetable` | ✅ FIXED | R01 R02 R03 R06 R08 R09 R10 | useStudentContext, guards added | May 30 2026 |
| P10 | Change Password | `/dashboard/student/change-password` | ✅ PASS | — | — | May 30 2026 |

---

#### 3.3 — Per-Page Audit Checklist (Run For Every Page)

For each page, verify every item. Mark ✅ pass, ❌ fail (log in issue tracker), or N/A.

**A. Context & Auth Safety**
- [ ] `useStudentContext()` is called at the top of the component (NOT `useStudent()`)
- [ ] `if (!loaded) return <LoadingSkeleton />` guard exists BEFORE any render logic
- [ ] `if (!student) return <ProfileNotFound />` guard exists BEFORE any render logic
- [ ] No `student.X` access appears before the null guard
- [ ] `student.id` is used (not `student.auth_user_id`) as the foreign key in all queries

**B. Supabase Query Correctness**
- [ ] `.from('table_name')` uses the exact correct table name (cross-reference Section 3.1)
- [ ] No `.from('fees')` — must be `.from('fee_installments')`
- [ ] Every query is scoped to the current student: `.eq('student_id', student.id)` or equivalent
- [ ] Marks queries: confirm `results_published` filter exists OR RLS is trusted to enforce it
- [ ] Supabase errors are captured (not silently swallowed) and displayed to the user
- [ ] No hardcoded UUIDs or tenant IDs in queries

**C. Loading & Empty States**
- [ ] A loading skeleton or spinner is shown while `useEffect` data fetch is in progress
- [ ] An empty state message is shown when the query returns zero rows (not a blank screen)
- [ ] Empty state includes a meaningful message (not just "No data")

**D. CRUD & Forms (where applicable)**
- [ ] All required fields have validation (client-side or HTML `required`)
- [ ] Submit button is disabled and shows loading indicator during submission
- [ ] On success: data list refreshes or optimistic update applied
- [ ] On error: error message shown inline next to the form (not just `console.error`)
- [ ] No form submits to a wrong/non-existent table

**E. Security & Tenant Isolation**
- [ ] No hardcoded tenant IDs or student IDs
- [ ] All queries are scoped to the logged-in student — no ability to query another student's data
- [ ] No admin-only fields or actions exposed to students

**F. UI/UX Consistency**
- [ ] Page has a visible heading/title
- [ ] Mobile layout is functional at 375px (no horizontal overflow, no broken grid)
- [ ] Consistent styling with rest of student dashboard (same card/button/table patterns)
- [ ] No raw TypeScript type errors rendered as visible text in the UI

**G. Feature Parity (check against admin side)**
- [ ] Every data field displayed on the admin side for this record type is either shown on the student side OR is intentionally hidden (with documented reason)
- [ ] Any action the admin can take that produces a student-visible outcome (e.g. approve → receipt) is reflected in the student UI
- [ ] Components that exist in `components/admin/` and are referenced in admin pages are evaluated for student-side reuse (receipt modal, status modals)

---

#### 3.4 — Issue Log

### ISSUE-001 — Fees: overdue badge renders gray instead of red
- **Status**: FIXED ✅ (May 30 2026, commit 89e529d)

### ISSUE-002 — Fees: dead `downloading` state variable never used
- **Status**: FIXED ✅ (May 30 2026, commit 89e529d)

### ISSUE-003 — Fees: student_fees_update_request RLS has no WITH CHECK
- **Status**: FIXED ✅ (May 30 2026, migration applied)

### ISSUE-004 — P2 Profile: photo upload violates storage RLS
- **Page**: P2 Profile
- **Severity**: MEDIUM (on hold)
- **Status**: ON HOLD 🔒

### ISSUE-005 — P3 Fees: Receipt not shown to student after payment is confirmed
- **Page**: P3 Fees (`app/dashboard/student/fees/FeesContent.tsx`)
- **Severity**: HIGH
- **Root Cause**: Admin side shows `ReceiptModal` (from `components/admin/ReceiptModal.tsx`) immediately after marking a fee as paid. Student side has NO receipt at all — not when admin marks it paid, not when viewing a paid installment. The `ReceiptModal` component exists but is only imported in `app/dashboard/admin/fees/page.tsx`. Students have no way to get a fee receipt.
- **Fields needed for receipt** (matching admin ReceiptModal props): `student_name`, `student_code`, `batch_name`, `installment_no`, `label`, `amount`, `paid_at`, `payment_method`, `approval_note`
- **Fix Required**:
  1. Add `payment_method` and `approval_note` to the student-side SELECT query in `FeesContent.tsx` (currently missing from select string)
  2. Add a "View Receipt" / download icon button on each PAID installment card
  3. Either reuse `components/admin/ReceiptModal.tsx` for students (check it has no admin-only logic) OR create a `components/student/FeeReceiptModal.tsx` that renders the same data in a print-friendly format
  4. The receipt should be printable (browser print or html2canvas/jsPDF if already available in the project)
- **Status**: OPEN ❌

### ISSUE-006 — P3 Fees: `payment_method` not fetched or displayed for paid installments
- **Page**: P3 Fees (`app/dashboard/student/fees/FeesContent.tsx`)
- **Severity**: MEDIUM
- **Root Cause**: The SELECT query does not include `payment_method` or `approval_note`. The `Installment` type also does not have these fields. So even when admin records the payment method (Cash / UPI / Bank Transfer etc.), the student cannot see how their fee was recorded as paid.
- **Fix Required**: Add `payment_method` and `approval_note` to the SELECT string and to the `Installment` type. Display payment method on paid installment cards (e.g. "Paid via UPI on 28 May").
- **Status**: OPEN ❌

### ISSUE-007 — P3 Fees: `approval_note` from admin never shown to student
- **Page**: P3 Fees (`app/dashboard/student/fees/FeesContent.tsx`)
- **Severity**: MEDIUM
- **Root Cause**: Admin can add an `approval_note` when marking a fee paid, rejecting, or waiving. This note is stored in `fee_installments.approval_note`. The student SELECT does not fetch this column, so the student never sees the admin's note (e.g. "Waived due to scholarship", "Paid via DD ref #123").
- **Note**: Do not confuse with `rejection_reason` — that is a separate column (currently fetched). `approval_note` is also needed.
- **Fix Required**: Add `approval_note` to SELECT and display it on the card below the rejection reason (similar treatment — small muted text with 📝 prefix).
- **Status**: OPEN ❌

### ISSUE-008 — P3 Fees: Realtime channel uses internal `studentIdRef` but component never passes `studentId` from StudentContext
- **Page**: P3 Fees (`app/dashboard/student/fees/FeesContent.tsx`)
- **Severity**: LOW
- **Root Cause**: The component does a fresh `supabase.auth.getUser()` + student lookup inside `useEffect` instead of using the already-loaded `student` from `useStudentContext()` context. This creates a duplicate DB round-trip on every page load. The rest of the student dashboard uses `useStudentContext()` context uniformly.
- **Fix Required**: Import `useStudentContext()` at the top of `FeesContent.tsx`, use `student.id` directly instead of fetching it again. Remove the duplicate `students` table lookup inside the effect. This also eliminates the need for `studentIdRef`.
- **Note**: The page wrapper (`fees/page.tsx`) already has a feature flag guard — `FeesContent` only renders if fees are enabled. Check that `useStudentContext()` is accessible from within `FeesContent` (it should be since `StudentProvider` wraps the entire dashboard layout).
- **Status**: OPEN ❌

### ISSUE-009 — P3 Fees: No Realtime update to badge/status when admin approves or rejects in real-time
- **Page**: P3 Fees (`app/dashboard/student/fees/FeesContent.tsx`)
- **Severity**: LOW
- **Root Cause**: Realtime subscription exists (✅) and fires `load()` on any change to the student's fee rows. However, since ISSUE-008 means the component does a fresh user lookup inside `load()`, if the student is already known (from context), the re-fetch is slightly inefficient. Once ISSUE-008 is fixed, the Realtime path should use `student.id` directly.
- **Fix Required**: Part of ISSUE-008 fix. After refactor, Realtime callback calls `load()` which uses `student.id` from context.
- **Status**: BLOCKED on ISSUE-008

---

#### 3.5 — P3 Feature Gap Analysis (Admin vs Student)

> This table maps every feature present in `app/dashboard/admin/fees/page.tsx` to its student-side equivalent.
> **Purpose**: Ensure the student sees everything they are entitled to see, and nothing they shouldn't.

| # | Feature in Admin Page | Student Should See? | Current Student Status | Action Required |
|---|----------------------|---------------------|------------------------|-----------------| 
| 1 | Summary stats: Total / Collected / Waived / Pending | ✅ Yes (own totals) | ✅ Present (Total Fee, Paid/Waived, Remaining, Overdue count) | None |
| 2 | Installment list with status badge (paid/pending/overdue/waived) | ✅ Yes | ✅ Present (fixed May 30) | None |
| 3 | Payment request badge (REQUESTED / APPROVED / REJECTED) | ✅ Yes | ✅ Present | None |
| 4 | Realtime subscription for live updates | ✅ Yes | ✅ Present (but has ISSUE-008 inefficiency) | Fix ISSUE-008 |
| 5 | Payment method shown on paid installments | ✅ Yes | ❌ Not fetched or displayed | Fix ISSUE-006 |
| 6 | Admin approval note visible | ✅ Yes | ❌ Not fetched or displayed | Fix ISSUE-007 |
| 7 | Receipt modal / printable receipt on paid fee | ✅ Yes | ❌ Not implemented | Fix ISSUE-005 |
| 8 | Rejection reason shown | ✅ Yes | ✅ Present (`rejection_reason` is fetched and shown) | None |
| 9 | Student payment request note | Student-written, so yes | ✅ Present | None |

---

## Page Status Tracker

| Page | Route | Status | Last Audited | Rules Applied |
|---|---|---|---|---|
| Student Home | `/dashboard/student` | ✅ DONE | 2026-05-29 | — |
| Timetable | `/dashboard/student/timetable` | ✅ FIXED | 2026-05-30 | R01 R02 R03 R06 R08 R09 R10 |
| Resources | `/dashboard/student/resources` | ✅ FIXED | 2026-05-30 | R01 R02 R03 R06 R08 R09 R10 R11 |
| Announcements | `/dashboard/student/announcements` | ✅ PASS | 2026-05-30 | — |
| Exams | `/dashboard/student/exams` | ✅ PASS | 2026-05-30 | — |
| Grievances | `/dashboard/student/grievances` | ✅ PASS | 2026-05-30 | — |
| Profile | `/dashboard/student/profile` | ✅ PASS (photo on hold) | 2026-05-30 | — |
| Change Password | `/dashboard/student/change-password` | ✅ PASS | 2026-05-30 | — |
| Fees | `/dashboard/student/fees` | 🔄 RE-OPENED | 2026-05-30 | R01-R12 (partial — open issues 005-009) |
| Attendance | `/dashboard/student/attendance` | 🔲 NEXT | — | — |
| Admin Dashboard | `/dashboard/admin` | 🔲 PENDING | — | — |
| Admin Students | `/dashboard/admin/students` | 🔲 PENDING | — | — |
| Admin Fees | `/dashboard/admin/fees` | 🔲 PENDING | — | — |
| Admin Batches | `/dashboard/admin/batches` | 🔲 PENDING | — | — |
| Admin Timetable | `/dashboard/admin/timetable` | 🔲 PENDING | — | — |
| Admin Resources | `/dashboard/admin/resources` | 🔲 PENDING | — | — |
| Admin Announcements | `/dashboard/admin/announcements` | 🔲 PENDING | — | — |

---

## API Route Audit

| Route | Auth Checked | tenant_id Scoped | Error Handling | Status |
|---|---|---|---|---|
| `GET /api/student/resources` | TBD | TBD | TBD | 🔲 PENDING |
| `GET /api/student/fees` | TBD | TBD | TBD | 🔲 PENDING |
| `POST /api/student/clear-password-reset` | TBD | TBD | TBD | 🔲 PENDING |
| `GET /api/student/profile` | TBD | TBD | TBD | 🔲 PENDING |
| `POST /api/student/grievance` | TBD | TBD | TBD | 🔲 PENDING |
| `GET /api/admin/*` | TBD | TBD | TBD | 🔲 PENDING |

> **Next Action:** Audit all `/api/student/` routes in P4-B — check R04 compliance.

---

## Supabase Connection Rules

| Context | Client to Use | Reason |
|---|---|---|
| Client component (`'use client'`) | `createClient()` from `@/lib/supabase/client` | Uses browser session cookie |
| API route / Server component | `createRouteHandlerClient({ cookies })` | Reads request cookie for session |
| Admin-only server ops | `createClient()` with `SUPABASE_SERVICE_ROLE_KEY` | Bypasses RLS — use sparingly |

### Connection Anti-Patterns (NEVER do these)
- ❌ Calling `createClient()` in an API route — will not have the user's session
- ❌ Using service role key in client components — exposes key to browser
- ❌ Calling `supabase.auth.getUser()` inside useEffect without awaiting context — race condition
- ❌ Running queries before `session` is confirmed — always await `getSession()` first in routes

---

## Feature Dependency Map

This map shows which DB tables, APIs, and context each feature depends on.
Use this before touching any file to understand blast radius.

| Feature | Context | Tables | API Routes | RLS Policies |
|---|---|---|---|---|
| Student Login | AuthContext | `students`, `auth.users` | — | `anon_lookup_login_email_by_code`, `student_self_select` |
| Student Dashboard Home | StudentContext | `students`, `fee_payments`, `announcements` | — | `student_self_select`, `admin_read_all_students` |
| Timetable | StudentContext | `timetables` | — | (none — filtered by batch_id) |
| Resources | StudentContext | — | `GET /api/student/resources` | server-side via service role |
| Announcements | StudentContext | `announcements` | — | tenant-scoped RLS |
| Exams | StudentContext | `exam_results` | — | tenant + student scoped |
| Grievances | StudentContext | `grievances` | — | student_self RLS |
| Profile | StudentContext | `students`, `batches` | — | `student_self_select` |
| Change Password | AuthContext only | `students` (clear flag) | `POST /api/student/clear-password-reset` | — |
| Fees | StudentContext | `fee_installments`, `fee_structures` | `GET /api/student/fees` | tenant + student scoped |

---

## P4 — Next Steps (Planned)

### P4-A: Student Dashboard Home page.tsx audit
- [ ] Read full `app/dashboard/student/page.tsx`
- [ ] Check hook usage, all data fetches, null guards
- [ ] Apply R01–R12 as needed
- [ ] Check for hardcoded colors (R06)
- [ ] Verify all DB tables accessed match Feature Dependency Map

### P4-B: API Route full audit
- [ ] Read every file in `app/api/student/`
- [ ] Verify R04 (auth check) on each route
- [ ] Verify R05 (tenant_id scoping) on each route
- [ ] Add missing error handling

### P4-C: Attendance page audit (P4 in original checklist)
- [ ] Run full per-page audit checklist (Section 3.3) against `app/dashboard/student/attendance/page.tsx`

### P4-D: Admin pages audit
- [ ] Apply same R01–R12 checklist to all admin pages
- [ ] Check admin context hook safety (parallel to student context issues)

### P4-E: Remaining open issues on Fees (P3)
- [ ] Fix ISSUE-005 (receipt modal for students)
- [ ] Fix ISSUE-006 (payment_method in SELECT + display)
- [ ] Fix ISSUE-007 (approval_note in SELECT + display)
- [ ] Fix ISSUE-008 (remove duplicate student fetch, use useStudentContext)
- [ ] Fix ISSUE-009 (unblocked once ISSUE-008 done)

---

*Last updated: 2026-05-30 — Sessions P1/P2/P3 complete. P4 next.*
