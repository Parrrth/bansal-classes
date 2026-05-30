# Bansal Classes — AI Fix Session Rules & Audit SOP

> Attach this file at the start of any new session to restore full context.
> Written: May 29 2026 | Last updated: May 30 2026 | Repo: github.com/Parrrth/bansal-classes | Supabase: mtlsovrvhftdbdbgctik (ap-south-1)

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

**G. Feature Parity (NEW — check against admin side)**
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
- **Root Cause**: The component does a fresh `supabase.auth.getUser()` + student lookup inside `useEffect` instead of using the already-loaded `student` from `useStudent()` context. This creates a duplicate DB round-trip on every page load. The rest of the student dashboard uses `useStudent()` context uniformly.
- **Fix Required**: Import `useStudent()` at the top of `FeesContent.tsx`, use `student.id` directly instead of fetching it again. Remove the duplicate `students` table lookup inside the effect. This also eliminates the need for `studentIdRef`.
- **Note**: The page wrapper (`fees/page.tsx`) already has a feature flag guard — `FeesContent` only renders if fees are enabled. Check that `useStudent()` is accessible from within `FeesContent` (it should be since `StudentProvider` wraps the entire dashboard layout).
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
| 5 | Show `payment_method` on paid installments | ✅ Yes | ❌ Not fetched, not shown | Fix ISSUE-006 |
| 6 | Show `approval_note` from admin | ✅ Yes (where applicable) | ❌ Not fetched, not shown | Fix ISSUE-007 |
| 7 | Fee Receipt (ReceiptModal) — printable | ✅ Yes (student's own receipt) | ❌ Completely missing | Fix ISSUE-005 |
| 8 | "Cancel payment request" action | ✅ Yes (student control) | ✅ Present | None |
| 9 | "Request Payment Confirmation" button | ✅ Yes (student action) | ✅ Present | None |
| 10 | Add/delete installments | ❌ Admin only | N/A — do not expose | None |
| 11 | Bulk approve/reject/waive | ❌ Admin only | N/A — do not expose | None |
| 12 | Batch generation of installments | ❌ Admin only | N/A — do not expose | None |
| 13 | Filter by batch / request status / student | ❌ Admin scope | N/A | None |
| 14 | Multi-select checkboxes | ❌ Admin only | N/A | None |
| 15 | Overdue breakdown by batch tooltip | ❌ Admin scope | N/A | None |
| 16 | Per-student drill-down | ❌ Admin scope | N/A (student sees own only) | None |

**Summary of required changes to P3:**
1. **ISSUE-006** — Add `payment_method` + `approval_note` to SELECT and display on card
2. **ISSUE-007** — Same as above (part of same fix)
3. **ISSUE-005** — Add fee receipt view/print on paid installments (reuse or adapt `ReceiptModal`)
4. **ISSUE-008** — Refactor to use `useStudent()` context, remove duplicate DB lookup

**Fix order**: ISSUE-008 → ISSUE-006+007 (same commit) → ISSUE-005 (receipt — largest change)

---

#### 3.6 — P3 Implementation Plan (Next Session)

When resuming P3, execute in this exact order:

**Step A — ISSUE-008: Refactor FeesContent to use StudentContext**
1. Add `import { useStudent } from '@/context/StudentContext'` at top of `FeesContent.tsx`
2. Add `const { student, loading: studentLoading } = useStudent()` at component top
3. Remove the inner `supabase.auth.getUser()` + students lookup inside `useEffect`
4. Replace `studentIdRef.current` with `student.id` everywhere
5. Guard: `if (studentLoading || !student) return <LoadingSkeleton />` before the main return
6. Update Realtime channel: use `student.id` directly

**Step B — ISSUE-006 + ISSUE-007: Add missing fields to SELECT and display**
1. Update SELECT string to add: `payment_method`, `approval_note`
2. Update `Installment` type to add: `payment_method: string | null`, `approval_note: string | null`
3. On paid installment cards, add below the due/paid date line:
   - `{inst.payment_method && <p className="text-xs text-gray-400 mt-0.5">Via {PAYMENT_METHOD_LABELS[inst.payment_method] ?? inst.payment_method}</p>}`
   - `{inst.approval_note && <p className="text-xs text-gray-500 mt-1">📝 {inst.approval_note}</p>}`
4. Use same `PAYMENT_METHOD_LABELS` map as admin: `{ cash:'Cash', upi:'UPI', bank_transfer:'Bank Transfer', cheque:'Cheque', dd:'Demand Draft', online:'Online', other:'Other' }`

**Step C — ISSUE-005: Fee Receipt**
1. First, check `components/admin/ReceiptModal.tsx` — does it contain any admin-only logic? If it is purely presentational (renders receipt data from props), it can be reused directly by importing in `FeesContent.tsx`
2. Add `const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)` to FeesContent
3. On each PAID installment card, add a "🧾 View Receipt" button
4. Clicking it sets `receiptData` with: `{ student_name, student_code, batch_name, installment_no, label, amount, paid_at, payment_method, approval_note }`
5. Render `{receiptData && <ReceiptModal data={receiptData} onClose={() => setReceiptData(null)} />}` (adjust props to match ReceiptModal's actual interface)
6. Verify the ReceiptModal has a print button — if not, add `<button onClick={() => window.print()}>Print</button>`
7. **Note**: `student_code` and `batch_name` are NOT in the current student SELECT. Must also add `students(student_code, batch_id, batches(name))` to the fee_installments query — OR fetch from `useStudent()` context since student context already has student name and batch info.

**Step D — UX Polish (after all above)**
1. Ensure paid installments have a visually distinct "paid" treatment — e.g. slightly muted opacity or a ✅ icon prefix
2. "Overdue" count in summary cards should link/scroll to the first overdue installment (anchor or filter button)
3. Consistent card padding, font sizes, and border radius with the rest of the student dashboard
4. Verify mobile layout at 375px — no overflow on installment cards

---

#### 3.7 — Per-Page Audit Checklist (Run For Every Page)

> Same as Section 3.3 — reproduced here for clarity. Use this checklist for P4 onwards.

**After P3 is fully done, next page is P4 — Attendance.**

**Starting action for P4 in a new session:**
```
1. Read: app/dashboard/student/attendance/page.tsx (full file)
2. Find: all .from('...') calls → cross-reference Section 3.1 table names
3. Verify: query scoped to .eq('student_id', student.id) or via auth
4. Verify: loading skeleton and empty state exist
5. Check: attendance status values match what the DB actually stores (present/absent/late?)
6. Check: date range filtering (if any) works correctly
7. Compare with admin attendance page (if exists) using same feature-gap table format as P3
```

---

### 🔲 STEP 4 — RLS Policy Verification — COMPLETE ✅

All policies verified May 29–30 2026 during Steps 2–3. Full inventory in Section 2.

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

### Feature Parity Rule (NEW)
> When auditing any student page, always check the corresponding admin page for the same data domain (fees → admin/fees, attendance → admin/attendance, etc.). Build a feature gap table (same format as Section 3.5). Never mark a page DONE if a student-relevant feature exists on the admin side but is absent from the student side.

### UX Consistency Rule (NEW)
> Every student page must use the same card/button/badge/table patterns. Before marking a page DONE, compare its visual treatment with P1 (Dashboard Home) and P2 (Profile) which are the reference pages for student dashboard UX. Common patterns to check:
> - Cards: `bg-white border border-gray-200 rounded-2xl px-5 py-4`
> - Badges: `text-xs px-2 py-0.5 rounded-full border font-medium capitalize`
> - Primary buttons: `bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl`
> - Secondary buttons: `border border-gray-200 text-gray-600 hover:bg-gray-50 rounded-xl`
> - Page heading: `text-xl font-bold text-gray-900` + subtitle `text-sm text-gray-500`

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

### Investigation Rules (unchanged)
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
