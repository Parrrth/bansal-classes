# Bansal Classes — Audit Sessions Log

> **Purpose:** Living document. Every bug found, fix applied, rule derived, and feature connection mapped.
> Every future fix MUST cross-reference a rule from this file or add a new one.
> Goal: sell-grade, zero-regression, production-perfect codebase.

---

## 🗂️ Table of Contents
1. [Golden Rules](#golden-rules)
2. [Session P1 — Auth & Student Context](#session-p1--auth--student-context)
3. [Session P2 — RLS & DB Connectivity](#session-p2--rls--db-connectivity)
4. [Session P3 — Student Page Null-Safety Audit](#session-p3--student-page-null-safety-audit)
5. [Page Status Tracker](#page-status-tracker)
6. [API Route Audit](#api-route-audit)
7. [Supabase Connection Rules](#supabase-connection-rules)
8. [Feature Dependency Map](#feature-dependency-map)

---

## Golden Rules

These rules are **non-negotiable** across the entire codebase. Violation = regression.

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

## Session P1 — Auth & Student Context

**Date:** May 2026  
**Scope:** `context/StudentContext.tsx`, `app/dashboard/student/layout.tsx`

### Problem
- `StudentContext` was fetching student row by `auth_user_id` but some code paths used `login_email` fallback incorrectly
- Layout was destructuring session as `{ session }` instead of `{ data: { session } }`
- `useStudent()` hook exposed raw `student | null` with no loading state — pages using it couldn't distinguish "loading" from "no profile"

### Fix Applied
- `StudentContext.tsx`: primary fetch by `auth_user_id`, self-healing fallback to `login_email` only if primary returns null
- `layout.tsx`: fixed destructure to `{ data: { session } }`
- Exports: `useStudentContext()` returns `{ student, loaded, error, reload }` — `useStudent()` kept for backward compat but deprecated

### Rules Derived
- R01, R02, R03

---

## Session P2 — RLS & DB Connectivity

**Date:** May 2026  
**Scope:** Supabase `students` table, `auth.users`

### Checks Run
| Check | Result |
|---|---|
| Students with null auth_user_id | ✅ 0 / 13 (all linked) |
| login_email matches auth.users.email | ✅ 13/13 |
| RLS: student_self_select | ✅ `auth_user_id = auth.uid()` |
| RLS: admin_read_all_students | ✅ `is_active = true` guard |
| RLS: students_insert | ⚠️ qual is null (open insert — review if public signup is intentional) |
| RLS: anon_lookup_login_email_by_code | ⚠️ qual is `true` (open to anon — intentional for login flow) |

### Rules Derived
- R04, R05

---

## Session P3 — Student Page Null-Safety Audit

**Date:** May 30, 2026  
**Scope:** All pages under `app/dashboard/student/`

### Page-by-Page Findings

| Page | File | Hook Used | loaded Guard | null State | Status |
|---|---|---|---|---|---|
| Timetable | `TimetableContent.tsx` | ~~useStudent~~→**useStudentContext** | ~~❌~~→**✅** | ~~❌~~→**✅** | **FIXED** |
| Resources | `ResourcesContent.tsx` | ~~useStudent~~→**useStudentContext** | ~~❌~~→**✅** | ~~❌~~→**✅** | **FIXED** |
| Announcements | `AnnouncementsContent.tsx` | useStudentContext | ✅ | ✅ | PASS |
| Exams | `ExamsContent.tsx` | useStudentContext | ✅ | ✅ | PASS |
| Grievances | `grievances/page.tsx` | useStudentContext | ✅ | ✅ | PASS |
| Profile | `profile/page.tsx` | useStudentContext | ✅ | ✅ | PASS |
| Change Password | `change-password/page.tsx` | none (auth only) | N/A | N/A | PASS |
| Fees | `fees/page.tsx` | useStudentContext | ✅ | ✅ | PASS (reference impl) |
| Dashboard Home | `page.tsx` | TBD | TBD | TBD | PENDING P4 |

### Fixes Pushed (this session)
1. `TimetableContent.tsx` — R01, R02, R03, R06, R08 applied
2. `ResourcesContent.tsx` — R01, R02, R03, R06, R08 applied; accent passed as prop to ResourceRow (R06)

### Rules Derived
- R06 (accent color), R07 (null narrowing), R08 (dep array), R09 (empty state), R10 (error state), R11 (API vs direct), R12 (skeleton design)

---

## Page Status Tracker

| Page | Route | Status | Last Audited | Rules Applied |
|---|---|---|---|---|
| Student Home | `/dashboard/student` | 🔲 PENDING | — | — |
| Timetable | `/dashboard/student/timetable` | ✅ FIXED | 2026-05-30 | R01 R02 R03 R06 R08 R09 R10 |
| Resources | `/dashboard/student/resources` | ✅ FIXED | 2026-05-30 | R01 R02 R03 R06 R08 R09 R10 R11 |
| Announcements | `/dashboard/student/announcements` | ✅ PASS | 2026-05-30 | — |
| Exams | `/dashboard/student/exams` | ✅ PASS | 2026-05-30 | — |
| Grievances | `/dashboard/student/grievances` | ✅ PASS | 2026-05-30 | — |
| Profile | `/dashboard/student/profile` | ✅ PASS | 2026-05-30 | — |
| Change Password | `/dashboard/student/change-password` | ✅ PASS | 2026-05-30 | — |
| Fees | `/dashboard/student/fees` | ✅ REFERENCE | 2026-05-30 | R01-R12 (reference impl) |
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

> **Next Action:** Audit all `/api/student/` routes in P4 — check R04 compliance.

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
| Fees | StudentContext | `fee_payments`, `fee_structures` | `GET /api/student/fees` | tenant + student scoped |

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

### P4-C: Admin pages audit
- [ ] Apply same R01–R12 checklist to all admin pages
- [ ] Check admin context hook safety (parallel to student context issues)

---

*Last updated: 2026-05-30 — Session P3 complete*
