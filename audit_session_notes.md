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
- `students` — main student records (has `auth_user_id`, `login_email`, `batch`, etc.)
- `fees` — fee records linked to student
- `results` — exam results
- `attendance` — attendance records
- `grievances` — student grievances/complaints
- `auth.users` — Supabase managed auth table (DO NOT modify directly)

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

### Session 2 (Profile Not Found)
- Students exist in DB but `auth_user_id` column is NULL → context query returns empty
- Fix: SQL backfill (see Section 4)

---

## SECTION 4 — Pending Fixes (Must Do In Order)

### STEP 1 — Fix Build Errors (LOCAL, then push)

**File: `context/StudentContext.tsx`**
- Remove all `<<<<<<< HEAD`, `=======`, `>>>>>>>` lines
- Keep ONE clean version of `StudentRow` type and context logic
- Correct version of StudentRow type:
```tsx
export type StudentRow = {
  id: string
  name: string
  email: string | null
  login_email: string | null
  auth_user_id: string | null
  batch: string | null
  phone: string | null
  guardian_name: string | null
  guardian_phone: string | null
  roll_number: string | null
  class: string | null
  section: string | null
  status: string | null
}
```

**File: `app/dashboard/student/layout.tsx` line ~111**
- Change: `supabase.auth.getSession().then(({  { session } }) => {`
- To: `supabase.auth.getSession().then(({ data: { session } }) => {`

After fixing locally, run `npm run build` to verify zero errors before pushing.

---

### STEP 2 — Fix "Student Profile Not Found" (Supabase SQL)

Run in Supabase SQL editor (mtlsovrvhftdbdbgctik):

```sql
-- Backfill auth_user_id from matching emails
UPDATE students s
SET auth_user_id = u.id
FROM auth.users u
WHERE s.auth_user_id IS NULL
  AND lower(s.login_email) = lower(u.email);

-- Verify remaining nulls (should be 0 if all students have auth accounts)
SELECT id, name, login_email, auth_user_id 
FROM students 
WHERE auth_user_id IS NULL AND login_email IS NOT NULL;
```

If students still show null after backfill → those students have no Supabase Auth account yet. Create them:
```sql
-- Check which emails are missing from auth.users
SELECT s.login_email 
FROM students s
LEFT JOIN auth.users u ON lower(s.login_email) = lower(u.email)
WHERE u.id IS NULL AND s.login_email IS NOT NULL;
```
For each missing email, use Supabase Dashboard → Authentication → Users → Invite User (or use admin API).

---

### STEP 3 — Audit Every Student Page for Null Safety

Pattern to enforce in EVERY student dashboard page:

```tsx
// Required pattern in all student pages
const { student, loading } = useStudent()

if (loading) return <div>Loading...</div>  // or skeleton
if (!student) return <div>Profile not found. Please contact admin.</div>
// ... rest of page
```

Pages to check:
- [ ] `app/dashboard/student/page.tsx`
- [ ] `app/dashboard/student/fees/page.tsx`
- [ ] `app/dashboard/student/results/page.tsx`
- [ ] `app/dashboard/student/attendance/page.tsx`
- [ ] `app/dashboard/student/grievances/page.tsx`
- [ ] `app/dashboard/student/profile/page.tsx`

---

### STEP 4 — Verify RLS Policies

Run in Supabase SQL editor:
```sql
SELECT tablename, policyname, cmd, qual 
FROM pg_policies 
WHERE tablename IN ('students', 'fees', 'results', 'attendance', 'grievances')
ORDER BY tablename, cmd;
```

Required policies on `students`:
- SELECT: `auth.uid() = auth_user_id`
- UPDATE: `auth.uid() = auth_user_id`

Required policies on related tables (fees, results, attendance, grievances):
- SELECT: join via student_id → `student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())`

---

### STEP 5 — Test Login Flow End-to-End

1. Go to https://bansal-classes-beta.vercel.app/portal?tab=student
2. Log in with a student email that exists in both `students` table and `auth.users`
3. Confirm dashboard loads with student name
4. Navigate to each sub-page (fees, results, attendance, grievances, profile)
5. Check browser console for any errors
6. Check Supabase logs (Dashboard → Logs → API) for 403/404 errors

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

### Vercel Build Failures
- Error location in build log always shows file + line number
- Common causes: merge conflicts, TypeScript errors, missing env vars
- Check env vars in Vercel Dashboard → Project → Settings → Environment Variables
- Required env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## SECTION 6 — Environment Variables Required

| Variable | Where | Value location |
|----------|-------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + `.env.local` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel + `.env.local` | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel only (server) | Supabase → Project Settings → API |

**Never commit `.env.local` to git.**

---

## SECTION 7 — Audit Checklist (Student Side)

Use this checklist when doing a full student-side audit:

### Auth & Session
- [ ] Login works at `/portal?tab=student`
- [ ] Redirect to `/dashboard/student` after login
- [ ] Session persists on page refresh
- [ ] Logout clears session and redirects to portal

### Dashboard Home
- [ ] Student name displays correctly
- [ ] Batch/class info shows
- [ ] No console errors

### Profile Page
- [ ] All student fields display
- [ ] Edit functionality works (if implemented)
- [ ] Photo upload works (if implemented)

### Fees Page
- [ ] Fee records load
- [ ] Pending/paid status correct
- [ ] Download receipt (if implemented)

### Results Page
- [ ] Results load for correct student
- [ ] Marks/grades display correctly

### Attendance Page
- [ ] Attendance percentage displays
- [ ] Date-wise records load

### Grievances Page
- [ ] Can submit new grievance
- [ ] Past grievances load
- [ ] Status (open/resolved) shows correctly

### Error States
- [ ] All pages show loading skeleton while fetching
- [ ] All pages show friendly message if data is null/empty
- [ ] No raw error objects rendered to screen

---

## SECTION 8 — Hallucination Guardrails for AI

If AI assistant starts suggesting changes without reading files first — STOP and ask it to read the file.

If AI claims a fix is done without showing you the diff — STOP and ask for the exact code change.

If AI suggests SQL that modifies `auth.users` directly — REJECT IT. Use Supabase Auth API only.

If AI says "the build should work now" without running `npm run build` — VERIFY YOURSELF before pushing.

Always ask: "Show me the exact lines being changed and what they're changing from/to."