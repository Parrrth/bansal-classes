# Bansal Classes — AI Fix Session Rules & Audit SOP

> Attach this file at the start of any new session to restore full context.
> Written: May 29 2026 | Repo: github.com/Parrrth/bansal-classes | Supabase: mtlsovrvhftdbdbgctik (ap-south-1)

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
- Student UPDATE: `student_fees_update_request`, `fees_update` — student can update own fee rows ✅

#### `grievances` table
- Student SELECT: `student_grievances_select`, `students_read_own_grievances` ✅
- Student INSERT: `student_grievances_insert`, `students_insert_own_grievances` ✅
- Student ALL: `grievances_student_all` (tenant_id + student_id match) ✅

#### `marks` table
- Student SELECT: `students_read_own_marks` — requires `results_published = true` on the linked exam ✅
- Student SELECT: `marks_read`, `marks_student_select`, `student_marks_read` ✅

**RLS CONCLUSION**: All required student-side policies exist and are correctly scoped. No missing policies as of May 29 2026.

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

### 🔲 STEP 3 — Full Student Dashboard Audit

> **Status**: NOT STARTED — begin here in next session
> **Last updated**: May 29 2026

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

**Definition of completion**: Every page in the checklist below is marked ✅ DONE with no open CRITICAL or HIGH issues.

**Success criteria**:
- Zero console errors on any student dashboard page after login
- Zero 403/406/404 errors in Supabase API logs for student queries
- Every page renders correct data for the logged-in student
- Every page shows a graceful state (skeleton/message) when data is loading or empty

---

#### 3.1 — Critical Schema Facts (Verified)

These are confirmed DB column names. Do NOT assume old names — always use these:

| Table | Key Columns |
|-------|-------------|
| `students` | `id`, `auth_user_id`, `login_email`, `name`, `batch_id`, `tenant_id`, `roll_number`, `class`, `section`, `status`, `phone`, `guardian_name`, `guardian_phone` |
| `fee_installments` | `id`, `student_id`, `tenant_id`, `amount`, `due_date`, `paid_date`, `status`, `installment_number` |
| `exams` | `id`, `tenant_id`, `batch_id`, `title`, `subject`, `exam_date`, `results_published` |
| `marks` | `id`, `exam_id`, `student_id`, `tenant_id`, `marks_obtained`, `max_marks` |
| `attendance` | `id`, `student_id`, `tenant_id`, `date`, `status` |
| `grievances` | `id`, `student_id`, `tenant_id`, `title`, `description`, `status`, `created_at`, `updated_at` |

**⚠️ WARNING**: The fee table is `fee_installments`, NOT `fees`. Any code using `.from('fees')` is broken.
**⚠️ WARNING**: Marks are visible to students ONLY when `exams.results_published = true`. RLS enforces this via `students_read_own_marks` policy. Any query bypassing this will return no data.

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
│   └── page.tsx                      ← P3: Fee installments list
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
| P1 | Dashboard Home | `/dashboard/student` | 🔲 NOT STARTED | — | — | — |
| P2 | Profile | `/dashboard/student/profile` | 🔲 NOT STARTED | — | — | — |
| P3 | Fees | `/dashboard/student/fees` | 🔲 NOT STARTED | — | — | — |
| P4 | Attendance | `/dashboard/student/attendance` | 🔲 NOT STARTED | — | — | — |
| P5 | Exams | `/dashboard/student/exams` | 🔲 NOT STARTED | — | — | — |
| P6 | Grievances | `/dashboard/student/grievances` | 🔲 NOT STARTED | — | — | — |
| P7 | Announcements | `/dashboard/student/announcements` | 🔲 NOT STARTED | — | — | — |
| P8 | Resources | `/dashboard/student/resources` | 🔲 NOT STARTED | — | — | — |
| P9 | Timetable | `/dashboard/student/timetable` | 🔲 NOT STARTED | — | — | — |
| P10 | Change Password | `/dashboard/student/change-password` | 🔲 NOT STARTED | — | — | — |

---

#### 3.3 — Per-Page Audit Checklist (Run For Every Page)

For each page, verify every item. Mark ✅ pass, ❌ fail (log in issue tracker), or N/A.

**A. Context & Auth Safety**
- [ ] `useStudent()` is called at the top of the component
- [ ] `if (loading) return <LoadingSkeleton />` guard exists BEFORE any render logic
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

---

#### 3.4 — Issue Log

> Add new issues below as they are found. Do not delete resolved issues — update their status.

```
### ISSUE-001 — [Title]
- **Page**: 
- **File**: 
- **Severity**: CRITICAL | HIGH | MEDIUM | LOW
- **Root Cause**: 
- **Evidence**: 
- **Fix Applied**: 
- **Verification**: 
- **Status**: OPEN | FIXED | VERIFIED ✅
```

---

#### 3.5 — Investigation Rules

1. **Evidence before conclusions** — always read the actual file before declaring a bug. Never assume.
2. **No duplicate work** — check this file's issue log and checklist before investigating a page already marked DONE.
3. **Trace the full execution path** — for a data bug: trace page → useStudent hook → supabase query → table → RLS policy before declaring root cause.
4. **Fix, verify, then document** — do not mark FIXED until the fix is confirmed working (build passes + page renders correctly).
5. **Targeted repo searches** — use `search_code` with `repo:Parrrth/bansal-classes` qualifier. Avoid fetching entire files unless the full content is needed.
6. **One connector call = one confirmed fact** — don't re-fetch a file just to re-confirm something already documented here.
7. **Update this file immediately** after every confirmed finding — never defer documentation to the end of a session.
8. **Schema is ground truth** — when in doubt about column names, run `SELECT column_name FROM information_schema.columns WHERE table_name = 'X'` in Supabase. Do not guess.
9. **Never run destructive SQL** (DROP, DELETE, TRUNCATE) without explicit user confirmation.
10. **Build before push** — after any code change, confirm `npm run build` produces zero TypeScript/ESLint errors before committing.

---

#### 3.6 — Recommended First Page: P1 — Dashboard Home

**Why start here:**
- It is the first page a student sees after login — highest impact
- At 16,116 bytes it is the largest page file — most complex, most likely to have issues
- It likely aggregates data from multiple tables (fee status, attendance summary, recent exams) making it most vulnerable to wrong table names
- If `.from('fees')` is used anywhere here instead of `.from('fee_installments')`, it will silently return empty data or throw a 404 from Supabase PostgREST

**Starting action for P1 in a new session:**
```
1. Read: app/dashboard/student/page.tsx (full file)
2. Find: all .from('...') calls → cross-reference Section 3.1 table names
3. Find: useStudent() call location → verify null guards exist below it
4. Find: all useEffect hooks → verify loading state management
5. Find: any hardcoded IDs → flag as security issue
```

---

### 🔲 STEP 4 — RLS Policy Verification — COMPLETE ✅

All policies verified May 29 2026 during Step 2. Full inventory in Section 2.

---

### 🔲 STEP 5 — End-to-End Login Flow Test

Run after Step 3 is fully complete:

1. Go to https://bansal-classes-beta.vercel.app/portal?tab=student
2. Log in with `b10f001@bansal.internal` (Parth Choudhary) to verify own student account
3. Confirm dashboard (P1) loads with student name and data
4. Navigate to each sub-page P2–P10 in order
5. On each page: check for console errors, network errors (DevTools → Network → filter 4xx/5xx)
6. Check Supabase Logs (Dashboard → Logs → API) for any 403/406 errors tied to student queries

---

## SECTION 5 — Rules for AI Fix Sessions

### Before Making ANY Change
1. **Always read the file first** before editing — never assume content
2. **Check git status** — are there uncommitted changes? Stash or commit first
3. **Confirm Supabase project ID** = mtlsovrvhftdbdbgctik before running SQL
4. **Never run destructive SQL** (DROP, DELETE, TRUNCATE) without explicit user confirmation
5. **Never push directly to main** without running `npm run build` locally first

### When Editing TypeScript/TSX Files
- Check for merge conflict markers FIRST: `grep -r "<<<<<<" ./app ./context ./lib ./components`
- After edits, always verify with: `npx tsc --noEmit`
- Turbopack is strict — even type-only syntax errors kill the build

### When Running SQL
- Always use `SELECT` first to preview affected rows before `UPDATE`
- Wrap updates in a transaction if touching multiple tables
- `auth.users` is managed by Supabase — read only, never INSERT/UPDATE directly
- Use `supabase.auth.admin.createUser()` API to create auth users programmatically

### When Debugging "Profile Not Found"
Root cause checklist (in order):
1. Is `students.auth_user_id` populated for this student? → Run backfill SQL
2. Is there an RLS policy blocking the SELECT? → Check pg_policies
3. Is the StudentContext query correct? → Check `.eq('auth_user_id', user.id)`
4. Is the auth session valid? → Check `supabase.auth.getUser()` in browser console
5. Is the student's email verified in Supabase Auth? → Check Auth dashboard

### Git Workflow
```bash
# Always work on a feature branch
git checkout -b fix/issue-name

# Test build before pushing
npm run build

# Push and let Vercel preview deploy
git push origin fix/issue-name

# Only merge to main after verifying preview URL
```
