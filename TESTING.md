# TESTING.md — Bansal Classes Platform QA Playbook (v2)

> **Purpose:** End-to-end QA pass before commercial deployment. Validates architecture, RLS, RBAC, and all UX workflows.
> **Password for all test accounts:** `TestPass123!`
> **Scope:** Auth, Dashboards, APIs, Database, CMS, Urgent Banners, Security, Performance.

---

## Step 0 — Fix Before Running Seed

> The `seed.sql` uses `ON CONFLICT (id) DO NOTHING` which does NOT protect against unique constraints on other columns (e.g. `subjects_code_key` on `code`). Before running seed, change every occurrence of:
> ```sql
> ON CONFLICT (id) DO NOTHING
> ```
> to:
> ```sql
> ON CONFLICT DO NOTHING
> ```

---

## Step 1 — Global Pre-Test Setup

### Objective
Ensure environment, schema, and seed data are in a known-good state before any module tests.

### Pre-requisites
- Supabase project accessible with service role key.
- Local `.env` set with correct `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- All migrations applied (see list below).
- `seed.sql` executed with `ON CONFLICT DO NOTHING` fix applied.
- All 9 test auth users created in Supabase Dashboard → Auth → Users.
- `auth_user_id` linked via the UPDATE snippets at bottom of `seed.sql`.

### Migrations — Apply in Order
| File | Purpose |
|------|---------|
| `seed_tenant_settings.sql` | Base tenant settings schema |
| `add_settings_columns.sql` | Extended settings columns |
| `cms_rls_and_seed.sql` | CMS pages, versions, RLS |
| `20260514_step9_rbac_admin_role_tracking.sql` | RBAC + role tracking |
| `20260518_phase_b_indexes.sql` | Performance indexes |
| `20260518_step12_urgent_announcements_rls.sql` | Urgent banner RLS |

### Steps

1. Run all migrations in Supabase SQL editor (in the order above). Confirm 0 errors.
2. Fix `ON CONFLICT` clauses in `seed.sql` (see Step 0 above).
3. Run `seed.sql` in Supabase SQL editor. Confirm 0 errors.
4. In Supabase → Auth → Users, create these accounts with password `TestPass123!`:
   - `superadmin@bansalclasses.com`
   - `admin@bansalclasses.com`
   - `content@bansalclasses.com`
   - `ops@bansalclasses.com`
   - `readonly@bansalclasses.com`
   - `arjun.sharma@student.bansalclasses.com`
   - `priya.verma@student.bansalclasses.com`
   - `rohit.gupta@student.bansalclasses.com`
   - `kavya.nair@student.bansalclasses.com`
5. Copy each user's UUID and run the commented UPDATE statements at the bottom of `seed.sql`.
6. Run `npx tsc --noEmit` locally. Fix any TypeScript errors.
7. Run `npm run build` locally or confirm Vercel deployment is green.

### Expected vs Actual

| Check | Expected | Actual |
|-------|----------|--------|
| All migrations | Applied, 0 errors | |
| `seed.sql` run | 0 errors, all rows inserted | |
| Re-run `seed.sql` | Still 0 errors (idempotent) | |
| Auth users created | 9 users present in Auth panel | |
| `auth_user_id` linked | All admins + students mapped | |
| `npx tsc --noEmit` | 0 TypeScript errors | |
| `npm run build` | Build succeeds | |

### Edge Cases
- Re-run `seed.sql` a second time — must produce 0 errors (idempotency check).
- Delete one auth user and recreate — confirm `auth_user_id` re-link works correctly.

---

## Step 2 — Credentials & Role Matrix (Reference)

| Role | Email | Password | Expected Landing Page |
|------|-------|----------|-----------------------|
| Superadmin | `superadmin@bansalclasses.com` | `TestPass123!` | `/admin/superadmin` |
| Owner Admin | `admin@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` |
| Content Admin | `content@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (CMS/announcements) |
| Ops Admin | `ops@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (students/fees/attendance) |
| Read-Only Admin | `readonly@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (view only) |
| Suspended Admin | `suspended@bansalclasses.com` | `TestPass123!` | Blocked at login |
| Student – Arjun | `arjun.sharma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Student – Priya | `priya.verma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Student – Rohit | `rohit.gupta@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Student – Kavya (Inactive) | `kavya.nair@student.bansalclasses.com` | `TestPass123!` | Blocked / inactive screen |

---

## Step 3 — Public Landing Page & Urgent Banners

### Objective
Validate that the homepage renders tenant branding correctly and urgent banners respect `is_active`, `expires_at`, and dismissal behaviour.

### Pre-requisites
- `tenant_settings`, `announcements`, `urgent_announcements` seeded.
- `urgent_announcements` RLS migration applied.
- Open browser in **incognito** (anonymous user).

### Steps

1. Navigate to `/` in incognito.
2. Verify branding:
   - Institute name: **Bansal Classes**
   - Tagline: **Excellence in Education Since 1991**
   - Primary colour: `#01696f`
   - Footer: `© 2026 Bansal Classes. All rights reserved.`
3. Check marquee:
   - Seeded marquee text scrolling across top (`marquee_enabled = true`).
4. Check urgent banners:
   - ✅ Info banner: "Admissions Open — JEE 2026 Batch" (severity = info)
   - ✅ Warning banner: "System Maintenance Tonight" (severity = warning)
   - ❌ Expired banner ("EXPIRED: Old Notice") must NOT appear
5. Click dismiss (✕) on the info banner:
   - Banner disappears without layout shift.
   - Other banner remains visible.
6. Resize to 375px (iPhone SE):
   - Banner, hero, and nav readable — no horizontal scroll.
7. Login as student (Arjun), return to `/`:
   - Same active banners still visible.
8. Login as admin, return to `/`:
   - Same active banners visible (target filtering is UI responsibility).

### Expected vs Actual

| Scenario | Expected | Actual |
|----------|----------|--------|
| Branding | Matches `tenant_settings` exactly | |
| Marquee | Seeded text scrolling | |
| Info banner | Visible, correct text + info style | |
| Warning banner | Visible, correct text + warning style | |
| Expired banner | Not rendered at all | |
| Dismiss | Banner gone, no layout break | |
| Mobile 375px | No overflow, readable | |

### Edge Cases
- In admin panel, deactivate all urgent banners → homepage shows no banner, no empty gap.
- Create a new banner with `is_dismissible = false` → no dismiss icon rendered.
- Set `maintenance_mode = true` in `tenant_settings` → verify maintenance behaviour (redirect or overlay).

---

## Step 4 — Authentication & RBAC

### Objective
Confirm login, session handling, and role-based access control for all user types.

### Pre-requisites
- All auth users created and linked.
- `/portal`, `/login`, `/reset-password` routes deployed.

### Steps — Login

1. Go to `/portal`.
2. Verify two tabs: **Student** and **Admin**.
3. Student tab:
   1. Enter random email + any password → error toast, no redirect.
   2. Enter Arjun's email + wrong password → error, no redirect.
   3. Enter Arjun's email + `TestPass123!` → redirect to `/student/dashboard`.
4. Logout. Admin tab:
   1. Login as `admin@bansalclasses.com` → `/admin/dashboard`.
   2. Logout. Login as `suspended@bansalclasses.com` → blocked (error or suspended screen).
   3. Logout. Login as `readonly@bansalclasses.com` → `/admin/dashboard`, view-only.

### Steps — RBAC Route Access

Test each route by logging in as the given user and navigating directly.

| Route | Logged In As | Expected | Actual |
|-------|-------------|----------|--------|
| `/admin/announcements` | Content Admin | Full CRUD access | |
| `/admin/cms` | Content Admin | Full CRUD access | |
| `/admin/students` | Content Admin | Access denied / redirect | |
| `/admin/fees` | Content Admin | Access denied / redirect | |
| `/admin/students` | Ops Admin | Full access | |
| `/admin/fees` | Ops Admin | Full access | |
| `/admin/settings` | Ops Admin | Access denied | |
| `/admin/settings` | Owner Admin | Full access | |
| `/admin/superadmin` | Owner Admin | Access denied | |
| Any admin route | Student (Arjun) | Redirect to student dashboard | |
| Any admin route | Suspended Admin | Blocked at login | |

### Expected vs Actual (Auth)

| Test | Expected | Actual |
|------|----------|--------|
| Invalid credentials | Error message, no navigation | |
| Valid student login | Redirect to `/student/dashboard` | |
| Valid admin login | Redirect to `/admin/dashboard` | |
| Suspended admin | Blocked, clear message | |
| Inactive student (Kavya) | Blocked, "account inactive" message | |

### Edge Cases
- Manually type `/admin/students` in browser while logged in as student → must redirect, not render.
- `/reset-password` flow: valid email → receives link → resets → can login with new password.
- Try `/reset-password` for suspended admin — follow your product policy.

---

## Step 5 — Student Dashboard

### Objective
Verify each section of the student dashboard shows correct personalised data and enforces RLS.

### Pre-requisites
- Seeded: `students`, `attendance`, `exams`, `exam_subjects`, `marks`, `fee_installments`, `timetables`, `announcements`, `grievances`.

### Steps (logged in as Arjun)

1. Login as `arjun.sharma@student.bansalclasses.com`.
2. **Header:** Verify name "Arjun Sharma", batch "JEE-A (Pinnacle)", code "BC2526001".
3. **Attendance tab:**
   - Shows 7 days of attendance.
   - Arjun: "present" for both morning and afternoon on all seeded dates.
4. **Exams & Marks tab:**
   - Unit Test 1 result: **162/180** visible.
   - Minor Test 1: **not shown** (results_published = false).
5. **Fees tab:**
   - 4 installments: #1 PAID, #2 PAID, #3 UNPAID, #4 UNPAID.
   - "Request Payment" action visible only for UNPAID rows.
6. **Timetable tab:**
   - JEE-A slots: Mon/Tue/Wed with correct subjects and faculty names.
7. **Announcements tab:**
   - 3 published announcements visible.
   - Pinned announcement at top.
   - Draft announcement ("DRAFT: New Batch Schedule") NOT visible.
8. **Grievances tab:**
   - Only Arjun's attendance grievance visible (not Priya's fee grievance).

### Steps (logged in as Priya)

1. Login as `priya.verma@student.bansalclasses.com`.
2. Attendance: Wednesday attendance shows **absent** (seeded pattern).
3. Fees: Q1 installment shows `UNPAID` + `REQUESTED` status.
4. Grievances: only Priya's fee grievance visible.

### Expected vs Actual

| Area | Expected | Actual |
|------|----------|--------|
| Header | Correct name/code/batch | |
| Arjun attendance | 7 days, all present | |
| Priya Wednesday absence | Visible in her dashboard only | |
| Unit Test 1 marks (Arjun) | 162/180 | |
| Minor Test 1 | Not shown | |
| Fees (Arjun) | 2 PAID, 2 UNPAID | |
| Fees (Priya) | Q1 REQUESTED | |
| Timetable | Correct slots/faculty | |
| Announcements | No drafts, pinned at top | |
| Grievances RLS | Only own grievances | |

### Edge Cases
- Login as **Dev Singh** (no attendance, no marks) → verify empty states for both sections.
- Login as **Kavya** (INACTIVE) → blocked, "Account inactive" message, no dashboard access.
- Slow network (DevTools throttle to Slow 3G) → skeleton loaders appear for each section.

---

## Step 6 — Admin Dashboard

### Objective
Validate admin management of students, fees, attendance, exams, announcements, urgent banners, and settings.

### Pre-requisites
- Seed data present.
- Admin auth configured.

### Steps (Owner Admin — `admin@bansalclasses.com`)

1. Login. Confirm redirect to `/admin/dashboard`.
2. **Student management:**
   - List shows 5 active + 1 inactive (Kavya flagged).
   - Filter by batch "JEE-A (Pinnacle)" → only JEE-A students shown.
   - Open Arjun's detail → tabs: Profile, Attendance, Marks, Fees all load correctly.
3. **Fee approvals:**
   - Locate Priya's Q1 installment (`UNPAID` + `REQUESTED`).
   - Approve → status becomes `PAID`.
   - Confirm Arjun's installments unchanged.
4. **Announcements:**
   - 3 published + 1 draft listed.
   - Edit draft → publish.
   - Login as student (Arjun) → confirm newly published announcement visible.
5. **Urgent banners:**
   - 2 active (info, warning) + 1 expired listed.
   - Deactivate the info banner.
   - Navigate to `/` → info banner no longer visible, warning still visible.
6. **Settings (`/admin/settings`):**
   - Change `tagline` to "Test Tagline 2026" → save.
   - No error. UI reflects new tagline.
   - Check audit log: entry for branding update present.

### Expected vs Actual

| Area | Expected | Actual |
|------|----------|--------|
| Student list | 5 active + 1 inactive | |
| Batch filter | Filters correctly | |
| Arjun detail tabs | All load with correct data | |
| Priya fee approval | Status → PAID | |
| Draft published | Visible in student dashboard | |
| Banner deactivated | Disappears from `/` | |
| Settings update | Saved, audit log entry created | |

### Edge Cases
- Save settings with an invalid timezone string → server-side validation error, no crash.
- Read-only admin: attempt to save/edit anything → all save buttons disabled or return 403.
- Soft-delete or deactivate a student account → student login blocked immediately.

---

## Step 7 — Superadmin & Audit Logs

### Objective
Validate platform-wide admin management and audit log integrity.

### Pre-requisites
- `admins` and `audit_logs` seeded.
- Superadmin route `/admin/superadmin` deployed.

### Steps

1. Login as `superadmin@bansalclasses.com`.
2. Navigate to `/admin/superadmin`.
3. Confirm all 6 admins listed with correct roles and statuses:
   - `suspended@...` clearly marked as suspended.
4. Change `content@...` from `content_admin` → `ops_admin`. Save.
5. Logout. Login as `content@...` → verify accessible sections now match `ops_admin` permissions.
6. Return as superadmin. Reactivate the suspended admin.
7. Open audit logs dashboard:
   - At least 5 seeded entries visible.
   - Filter by `action_type = 'admin_suspended'` → shows only that entry.
   - Confirm new entries for role change and reactivation were logged.

### Expected vs Actual

| Test | Expected | Actual |
|------|----------|--------|
| All 6 admins listed | Correct roles and statuses | |
| Role change | Persisted and RBAC updates | |
| Content admin with new role | Sees ops sections, not CMS | |
| Suspended admin reactivated | Can login again | |
| Audit log entries | Old + new entries with metadata | |
| Audit filter | Filters correctly by action_type | |

### Edge Cases
- Superadmin attempts to change their own role → should be blocked or require extra confirmation.
- Attempt to delete an admin referenced in audit logs → soft-delete or clear error.

---

## Step 8 — CMS Pages

### Objective
Verify CMS page creation, draft/publish flow, versioning, RLS, and public rendering.

### Pre-requisites
- `cms_rls_and_seed.sql` applied.
- CMS admin routes and public page routes deployed.
- Content admin (`content@...`) has `manage_cms` permission.

### Steps

1. Login as `content@bansalclasses.com`.
2. Navigate to `/admin/cms`.
3. Create new page:
   - Title: "About JEE Coaching"
   - Slug: auto-generated (e.g. `about-jee-coaching`)
   - Body: headings + paragraphs + at least one link
   - Status: **Draft**
4. Save → page listed with "Draft" badge, no error.
5. Publish → status becomes "Published". Version snapshot created (check version list if exposed in UI).
6. Navigate to public URL (e.g. `/pages/about-jee-coaching`) in incognito → page renders correctly.
7. Change status back to Draft → public URL now returns 404 or access denied.

### Expected vs Actual

| Test | Expected | Actual |
|------|----------|--------|
| Draft save | No error, status = Draft | |
| Draft URL | Not accessible publicly | |
| Publish | Status = Published, version created | |
| Public view (anon) | Content renders correctly | |
| Unpublish | Public URL inaccessible | |

### Edge Cases
- Student token attempts CMS POST/PUT via DevTools → RLS blocks write, returns 403.
- Suspend the admin who published a page → page remains publicly accessible (correct).

---

## Step 9 — Attendance & Marks (Admin)

### Objective
Confirm admin edits to attendance and marks reflect immediately in student dashboards.

### Pre-requisites
- Seeded attendance and marks.
- Ops admin has `manage_attendance` permission.

### Steps — Attendance

1. Login as `ops@bansalclasses.com`.
2. Go to `/admin/attendance`.
3. Select batch "JEE-A (Pinnacle)", pick a date from the last 7 days.
4. Verify Arjun shows "present" for that date.
5. Change Arjun's status to "absent" → save.
6. Login as Arjun → confirm that date now shows "Absent" in his dashboard.
7. Revert to "present" for cleanup.

### Steps — Marks

1. As owner or ops admin, go to `/admin/exams` → select "Unit Test 1 — Mechanics".
2. Change Priya's marks from 147 → 150.
3. Save → no error.
4. Login as Priya → marks show 150/180.

### Expected vs Actual

| Area | Expected | Actual |
|------|----------|--------|
| Attendance edit | Reflected in student view | |
| Marks edit | Reflected in student view | |
| Marks > max_marks | Validation error, not saved | |

### Edge Cases
- Enter marks value of 200 for a 180-max exam → client/server validation rejects.
- Mark attendance for a date older than current batch start → check if UI restricts this.

---

## Step 10 — Fees & Payment Requests

### Objective
Validate fee installment states, student payment request flow, and admin approval/rejection.

### Steps

1. Login as Arjun. Go to Fees tab.
2. Click "Request Payment" on installment #3 (UNPAID) → status updates to `REQUESTED`.
3. Login as owner admin. Open fee approval queue.
4. See Priya's Q1 (`REQUESTED` from seed) and Arjun's new request.
5. Approve Priya's installment → status becomes `PAID`.
6. Reject Arjun's request with a reason → status resets to `UNPAID`.
7. Login as Arjun → confirm installment #3 shows rejection reason or back to UNPAID.

### Expected vs Actual

| Test | Expected | Actual |
|------|----------|--------|
| Student request | `payment_request_status = REQUESTED` | |
| Admin approval | `status = PAID`, queue entry cleared | |
| Admin rejection | `status = UNPAID`, reason visible | |

### Edge Cases
- Submit duplicate requests on same installment → should not create multiple queue entries.
- Read-only admin opens fee queue → approve/reject buttons absent or non-functional.

---

## Step 11 — Grievances

### Objective
Ensure students can raise grievances, admins can triage, and RLS isolates records.

### Steps

1. Login as Arjun.
2. Grievances section → only his attendance grievance visible (not Priya's).
3. Submit new grievance: category "fee", subject "Fee not showing", description "Q3 still UNPAID".
4. Confirm grievance created with status "open".
5. Login as ops admin.
6. View grievances list → Arjun's old + new grievance + Priya's fee grievance visible.
7. Change status of one from "open" → "in_review" → save.
8. Login as Arjun → grievance shows "in_review" status.

### Expected vs Actual

| Test | Expected | Actual |
|------|----------|--------|
| Student view | Only own grievances | |
| Admin view | All grievances | |
| Status change | Reflected in student view | |

### Edge Cases
- Student tries to access another student's grievance via URL manipulation → RLS blocks it, 403 or empty response.
- Student attempts to edit a resolved grievance → blocked or read-only per policy.

---

## Step 12 — Security & RLS

### Objective
Validate row-level security and input hardening across all sensitive endpoints.

### Pre-requisites
- Browser DevTools open.
- Access to a terminal with `curl`.

### Steps — RLS: Students Table

1. Login as Arjun. Open DevTools → Network tab.
2. Find any Supabase REST call from the student dashboard.
3. Copy the `Authorization: Bearer <token>` header value.
4. Run in terminal:
```bash
curl "https://<PROJECT_REF>.supabase.co/rest/v1/students?select=*" \
  -H "Authorization: Bearer <ARJUN_TOKEN>" \
  -H "apikey: <ANON_KEY>"
```
5. Confirm response contains **only Arjun's row** (not all 6 students).

### Steps — RLS: CMS & Urgent Banners (Unauthorised Write)

1. As student (logged in), open DevTools → Console.
2. Attempt a write:
```js
const { data, error } = await supabase
  .from('urgent_announcements')
  .insert({ title: 'Hack', body: 'Test', severity: 'critical', is_active: true });
console.log(error); // Should be a permission denied error
```
3. Confirm error (not null) and no row inserted.

### Steps — Input Hardening

In the following free-text inputs, enter:
- `test ' OR 1=1--`
- `<script>alert('xss')</script>`

Test these fields:
- Grievance description
- Announcement body
- CMS page body

For each: confirm the page does not crash, no SQL error appears, and the string is stored/rendered safely (no script execution).

### Expected vs Actual

| Test | Expected | Actual |
|------|----------|--------|
| Students RLS (curl) | Only Arjun's row returned | |
| Urgent banner write as student | Permission denied error | |
| CMS write as student | Permission denied error | |
| SQL injection payload | Stored as plain text, no DB error | |
| XSS payload | Escaped in UI, no alert popup | |

---

## Step 13 — Responsive & Performance

### Objective
Verify layout and performance across key breakpoints.

### Steps

Test `/`, `/portal`, `/student/dashboard`, `/admin/dashboard` at:

| Width | Device | Key Checks |
|-------|--------|------------|
| 375px | iPhone SE | Nav collapses, cards stack, no horizontal scroll |
| 390px | iPhone 14 | Banners readable, touch targets ≥ 44px |
| 768px | iPad | 2-column layouts where appropriate |
| 1024px | Laptop | Admin sidebar visible |
| 1280px+ | Desktop | Content breathes, no overflow |

Additionally:
1. Throttle to Slow 3G in DevTools → skeleton loaders appear for all data sections.
2. Run Lighthouse (Chrome DevTools) on `/` and `/student/dashboard`:
   - Target: Performance ≥ 80, Accessibility ≥ 90, Best Practices ≥ 90, SEO ≥ 80.
3. Verify no console errors on any page.

---

## Step 14 — 10-Minute Pre-Launch Quick Pass

Run this as the final sign-off before every production deployment or client handoff.

```
 1. Navigate to /  → public page loads, banners visible, branding correct
 2. Login as admin@bansalclasses.com  → /admin/dashboard loads
 3. Student list  → all 6 students visible, inactive flagged
 4. Approve a fee request  → status changes, visible in student dashboard
 5. Audit log  → new entry present from step 4
 6. Login as arjun.sharma@student.bansalclasses.com  → dashboard loads
 7. Check marks  → Unit Test 1 shows 162/180
 8. Deactivate urgent banner in admin  → disappears from / after refresh
 9. RLS curl test  → only Arjun's row returned with his token
10. Logout all sessions  → all routes require re-login
```

---

## Step 15 — Commercial Readiness Checklist

Before onboarding a real institute:

- [ ] All test auth users removed from Supabase Auth panel
- [ ] `tenant_settings` updated with client's branding, colours, contact details
- [ ] Client `owner_admin` created and walkthrough completed
- [ ] RLS tests passed (cross-student isolation verified)
- [ ] Environment variables correct on Vercel (URL, anon key, service role key)
- [ ] Custom domain configured and SSL active
- [ ] No hardcoded "Bansal Classes" strings outside `tenant_settings`/CMS
- [ ] `npx tsc --noEmit` passes with 0 errors
- [ ] `npm run build` passes with 0 errors
- [ ] 10-Minute Quick Pass (Step 14) completed and green
- [ ] Lighthouse scores meet targets on production domain
EOF

git add TESTING.md
git commit -m "docs: update TESTING.md to QA Playbook v2 with step-by-step execution plan"
git push
```

Run that single block in your terminal from the project root. It will:
1. Write the full `TESTING.md` v2
2. Stage it
3. Commit with a clean message
4. Push to your remote

**Then your execution order is:**

1. **Fix seed.sql** — swap `ON CONFLICT (id) DO NOTHING` → `ON CONFLICT DO NOTHING` everywhere
2. **Step 1** — run migrations + seed + create auth users + link `auth_user_id`
3. **Steps 3–13** — work through each module top to bottom
4. **Step 14** — 10-minute quick pass as final gate before sharing with a client

