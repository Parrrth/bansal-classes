# TESTING.md — Bansal Classes Platform QA Playbook (v2)

> **Purpose:** End-to-end QA pass before commercial sale: validate architecture, RLS, RBAC, and all UX workflows.  
> **Scope:** Auth, dashboards, APIs, database, CMS, urgent communication, and security edge cases.

---

## 1. Global Pre‑Test Setup

### 1.1 Objective
Ensure environment, schema, and seed data are in a known-good state before any module tests.

### 1.2 Pre‑requisites
- Supabase project with all migrations applied (including RBAC, CMS, urgent announcements, indexes).
- Local `.env` or Vercel env set with correct Supabase URL/keys.
- `seed.sql` executed successfully in Supabase SQL editor with no errors (see root of repo).
- All test auth users created in **Supabase → Auth → Users** with password `TestPass123!`.
- `auth_user_id` linked in `admins` and `students` using the UPDATE snippets at bottom of `seed.sql`.

### 1.3 Steps

1. Run all migrations:
   - Confirm `supabase/migrations/*` all succeed, especially:
     - `seed_tenant_settings.sql`
     - `add_settings_columns.sql`
     - `cms_rls_and_seed.sql`
     - `20260514_step9_rbac_admin_role_tracking.sql`
     - `20260518_phase_b_indexes.sql`
     - `20260518_step12_urgent_announcements_rls.sql`
2. Execute `seed.sql` in Supabase SQL editor.
3. Create the following users in **Auth → Users**, password `TestPass123!`:
   - `superadmin@bansalclasses.com`
   - `admin@bansalclasses.com`
   - `content@bansalclasses.com`
   - `ops@bansalclasses.com`
   - `readonly@bansalclasses.com`
   - `arjun.sharma@student.bansalclasses.com`
   - `priya.verma@student.bansalclasses.com`
   - `rohit.gupta@student.bansalclasses.com`
   - `kavya.nair@student.bansalclasses.com`
4. Copy their UUIDs and run the commented UPDATEs in `seed.sql` to populate `auth_user_id`.
5. Run `npx tsc --noEmit` locally.
6. Ensure Vercel build is green and deployment URL (e.g. `https://bansal-classes-beta.vercel.app`) is live.

### 1.4 Expected vs Actual

| Check | Expected | Actual |
| --- | --- | --- |
| Migrations status | All migrations applied, no errors |  |
| `seed.sql` execution | 0 errors, all inserts ok |  |
| Auth users count | All 9 test users present |  |
| `auth_user_id` linkage | All admins/students mapped |  |
| `tsc --noEmit` | 0 TypeScript errors |  |
| Vercel deployment | Live, no build errors |  |

### 1.5 Edge Cases
- Re-run `seed.sql` to confirm idempotency.
- Delete and re-create one of the auth users, then re-link `auth_user_id` to ensure linkage scripts work.

---

## 2. Credentials Matrix (Reference)

| Role | Email | Password | Expected Landing Page |
|---|---|---|---|
| Superadmin | `superadmin@bansalclasses.com` | `TestPass123!` | `/admin/superadmin` |
| Owner Admin | `admin@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` |
| Content Admin | `content@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (CMS/announcements only) |
| Ops Admin | `ops@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (students/fees/attendance) |
| Read-Only Admin | `readonly@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` (view-only) |
| Student (Arjun) | `arjun.sharma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Student (Priya) | `priya.verma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Student (Rohit) | `rohit.gupta@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| Inactive Student | `kavya.nair@student.bansalclasses.com` | `TestPass123!` | Blocked / inactive screen |
| Suspended Admin | `suspended@bansalclasses.com` | `TestPass123!` | Blocked at login |

---

## 3. Public Landing & Urgent Communication

### 3.1 Objective
Validate that the public homepage renders tenant branding, standard announcements, and urgent banners correctly, respecting expiry and dismissal.

### 3.2 Pre‑requisites
- `tenant_settings` seeded with Bansal Classes branding.
- `announcements` and `urgent_announcements` rows present from `seed.sql`.
- `urgent_announcements` RLS migration applied.

### 3.3 Steps

1. Navigate to `/` (public root) as an anonymous user.
2. Verify:
   - Branding (name, tagline, colors, contact details) match `tenant_settings`.
   - Marquee text is visible if `marquee_enabled = true`.
3. Check urgent banners:
   - Info banner: “Admissions Open — JEE 2026 Batch”.
   - Warning banner: “System Maintenance Tonight”.
   - Ensure expired banner (“EXPIRED: Old Notice”) is not shown.
4. Click the dismiss (×) on one banner:
   - Confirm it hides without layout break.
5. Resize viewport to ~375px wide:
   - Ensure banner wraps correctly and does not overlap nav.
6. Toggle between logged-out and logged-in (student/admin):
   - Verify the same `is_active` and non‑expired urgent banners appear; any target‑specific behavior is consistent with product spec (e.g., `target = 'students'` visible only when logged in as student).

### 3.4 Expected vs Actual

| Scenario | Expected | Actual |
| --- | --- | --- |
| Branding visible | Tenant name, hero title, tagline, footer match DB |  |
| Marquee | Seeded marquee text scrolling |  |
| Info banner | Visible, correct text, severity style “info” |  |
| Warning banner | Visible, correct text, severity style “warning” |  |
| Expired banner | Not rendered at all |  |
| Dismiss | Banner disappears, page layout intact |  |
| Mobile layout | Banner and hero content readable at 375px |  |
| Target behaviour | `target` filtering works as intended |  |

### 3.5 Edge Cases
- Mark all urgent banners inactive in admin → homepage should show no banner and no empty gaps.
- Create a new urgent banner with `is_dismissible = false` → ensure no dismiss icon appears and layout still okay.
- Set `maintenance_mode = true` in `tenant_settings` → verify that public routes redirect or show maintenance page (if implemented).

---

## 4. Auth & RBAC

### 4.1 Objective
Confirm that authentication and role-based navigation/authorization are correct for all user types.

### 4.2 Pre‑requisites
- All auth users seeded and linked to `admins`/`students`.
- `/portal`, `/login`, and `/reset-password` routes deployed.

### 4.3 Steps — Login via `/portal`

1. Go to `/portal`.
2. Verify two tabs: **Student** and **Admin**.
3. Under Student:
   1. Attempt login with invalid credentials (random email).
   2. Attempt login with `arjun.sharma@...` + wrong password.
   3. Login with correct Arjun credentials.
4. Under Admin:
   1. Login with `admin@bansalclasses.com`.
   2. Logout and login with `suspended@bansalclasses.com`.
   3. Login with `readonly@bansalclasses.com`.

### 4.4 Expected vs Actual (Auth Flow)

| Test | Expected | Actual |
| --- | --- | --- |
| Invalid student credentials | Error message/toast, no navigation |  |
| Arjun valid login | Redirect to `/student/dashboard` |  |
| Admin valid login (`admin@`) | Redirect to `/admin/dashboard` |  |
| Suspended admin login | Blocked: error or dedicated “suspended” screen |  |
| Read-only admin login | `/admin/dashboard` with view-only UI |  |

### 4.5 RBAC Route Access Matrix

Test each route as indicated:

| Route | User | Expected | Actual |
| --- | --- | --- | --- |
| `/admin/students` | Content Admin | Access denied / redirect |  |
| `/admin/fees` | Content Admin | Access denied / redirect |  |
| `/admin/announcements` | Content Admin | Full CRUD |  |
| `/admin/cms` | Content Admin | Full CRUD |  |
| `/admin/students` | Ops Admin | Full access |  |
| `/admin/fees` | Ops Admin | Full access |  |
| `/admin/settings` | Ops Admin | Access denied |  |
| `/admin/settings` | Owner Admin | Full access |  |
| `/admin/superadmin` | Owner Admin | Access denied |  |
| Any route | Suspended Admin | Blocked at login |  |

### 4.6 Edge Cases
- Attempt to manually navigate to an admin route as a student (type URL in browser) → should redirect to appropriate “not authorized” or dashboard.
- Open `/reset-password` flow:
  - For known email, token-based reset works.
  - For suspended / inactive user, either block or follow your product policy.

---

## 5. Student Dashboard Module

### 5.1 Objective
Verify that student dashboards show correct personalized data (profile, attendance, exams, fees, timetable, announcements, grievances) and enforce RLS.

### 5.2 Pre‑requisites
- Seeded `students`, `attendance`, `exams`, `exam_subjects`, `marks`, `fee_installments`, `timetables`, `announcements`, `grievances`.  
- Student logins functioning.

### 5.3 Steps — Logged in as Arjun

1. Login as `arjun.sharma@student.bansalclasses.com` from `/portal`.
2. On `/student/dashboard`, verify header:
   - Name: “Arjun Sharma”.
   - Batch: “JEE-A (Pinnacle)”.
   - Code: “BC2526001”.
3. Attendance tab:
   - See ~7 days of entries.
   - For Arjun: present both morning and afternoon for each seeded date.
4. Exams & marks tab:
   - Unit Test 1 result visible with 162/180.
   - Minor Test 1 not shown (results not published).
   - Verify absent mark for Rohit appears as “AB” or equivalent when you impersonate/login as Rohit.
5. Fees tab:
   - Show 4 installments for Arjun:
     - #1: PAID
     - #2: PAID
     - #3: UNPAID
     - #4: UNPAID
   - Payment request action visible only for UNPAID rows.
6. Timetable tab:
   - JEE-A timetable showing Monday/Tuesday/Wednesday slots with correct subjects and faculty.
7. Announcements tab:
   - Show published announcements (Results, Holiday, Fee Reminder).
   - Pinned announcements appear at top.
   - Draft announcement not visible.
8. Grievances tab:
   - Arjun sees his own grievance about attendance.
   - Does not see Priya’s fee grievance.

### 5.4 Expected vs Actual

| Area | Expected | Actual |
| --- | --- | --- |
| Header | Name, code, batch correct |  |
| Attendance list | 7 days, mostly "present" |  |
| Priya’s Wednesday absences | Visible only in her dashboard |  |
| Arjun Unit Test marks | 162/180 visible, correct exam name |  |
| Minor Test | Not shown |  |
| Fees | 2 PAID, 2 UNPAID for Arjun; Q1 REQUESTED for Priya |  |
| Timetable | Correct subjects/faculty per day |  |
| Announcements | No drafts, pinned at top |  |
| Grievances RLS | Only own grievances visible |  |

### 5.5 Edge Cases
- Login as Dev (no attendance, no marks) → verify empty states for attendance/exams.
- Login as Kavya (INACTIVE) → verify that dashboard is blocked and an “Account inactive” message is shown.
- Reduce connection speed (DevTools) to check skeleton loaders for dashboard sections.

---

## 6. Admin Dashboard Module

### 6.1 Objective
Validate that admins can manage students, fees, attendance, exams, announcements, urgent banners, and settings according to their permissions.

### 6.2 Pre‑requisites
- Seed data present.
- Admin auth configured.
- Admin layout working.

### 6.3 Steps — Owner Admin (`admin@...`)

1. Login as `admin@bansalclasses.com`, expect `/admin/dashboard`.
2. Student management:
   - View student list: 5 active + 1 inactive (Kavya).
   - Filter by batch “JEE-A (Pinnacle)” and confirm only JEE-A students appear.
   - Open Arjun’s detail: tabs Profile, Attendance, Marks, Fees.
3. Fee approvals:
   - Open fee queue; locate Priya’s Q1 installment with status `UNPAID` and `REQUESTED`.
   - Approve → status becomes `PAID`.
   - Check Arjun’s installments remain unchanged.
4. Announcements:
   - List shows 3 published + 1 draft.
   - Edit draft and publish; confirm it appears on student dashboard afterwards.
5. Urgent banners:
   - Open urgent banners screen.
   - Confirm 2 active banners (info, warning) and 1 expired.
   - Deactivate one of the active banners; verify it disappears from `/` after refresh.
6. Settings:
   - Go to `/admin/settings`.
   - Change `primary_color` or `tagline`, save, and confirm:
     - No error.
     - UI picks up new value.
   - Audit log should have an entry for branding update.

### 6.4 Expected vs Actual

| Area | Expected | Actual |
| --- | --- | --- |
| Student list | All seeded students, inactive flagged |  |
| Batch filter | Filters correctly |  |
| Arjun detail | All tabs present, data correct |  |
| Priya fee approval | Status from REQUESTED → PAID |  |
| Draft announcement | Becomes published and visible to students |  |
| Urgent banners | Deactivated banner disappears from public page |  |
| Settings update | Saves successfully, reflected in UI & audit log |  |

### 6.5 Edge Cases
- Attempt to delete an announcement or banner that is referenced in audit_logs → should either soft-delete or handle gracefully.
- Try saving settings with invalid values (e.g., bad timezone) → server‑side validation should show clear errors, not crash.

---

## 7. Superadmin & Audit Log Module

### 7.1 Objective
Ensure platform‑wide admin management and audit logs function correctly.

### 7.2 Pre‑requisites
- `admins` and `audit_logs` seeded.
- Superadmin route `/admin/superadmin` implemented.

### 7.3 Steps

1. Login as `superadmin@bansalclasses.com`.
2. Visit `/admin/superadmin`:
   - Confirm all 6 admins listed, with roles and status.
   - Suspended admin clearly marked (badge).
3. Change role of `content@...` from `content_admin` to `ops_admin`:
   - Save and verify.
   - Re-login as content admin; verify that accessible sections change accordingly (students/fees/attendance now enabled, CMS maybe disabled depending on permissions column).
4. Reactivate the Suspended Admin.
5. Open audit log dashboard:
   - Confirm at least 5 entries seeded (admin_created, student_created, banner_published, admin_suspended, branding_updated).
   - Filter by `action_type = 'admin_suspended'`.
   - Confirm new entries for role change and reactivation.

### 7.4 Expected vs Actual

| Test | Expected | Actual |
| --- | --- | --- |
| Superadmin list | All admins, correct roles/status |  |
| Role change | Persisted and affects RBAC |  |
| Reactivation | Suspended admin becomes active |  |
| Audit log entries | Old + new entries visible with metadata |  |
| Audit filter | Filters by action_type and date range |  |

### 7.5 Edge Cases
- Try changing superadmin’s own role → should be blocked, or at least carefully controlled.
- Attempt to delete an admin who has audit log references → either soft-delete or refuse with clear error.

---

## 8. CMS Pages Module

### 8.1 Objective
Verify CMS page management, RLS, and public rendering of published content.

### 8.2 Pre‑requisites
- `cms_rls_and_seed.sql` applied.
- CMS routes under `/admin/cms` and public pages under `/pages/[slug]` (or equivalent) implemented.
- At least one admin with `manage_cms` permission (content_admin or owner_admin).

### 8.3 Steps

1. Login as `content@bansalclasses.com`.
2. Open `/admin/cms`:
   - Seeded pages may appear (depending on tenant_id alignment), or list may be empty — in either case:
3. Create a new page:
   - Title: `About JEE Coaching`.
   - Slug auto‑generated (e.g. `/about-jee-coaching`).
   - Body: rich text with headings, paragraphs, and links.
   - Status: Draft.
4. Save draft:
   - Page appears with `Draft` status.
5. Publish:
   - Change status to Published and save.
   - Confirm a version snapshot is created (if UI exposes version history).
6. Visit public URL:
   - Navigate to `/pages/about-jee-coaching` (or your route pattern).
   - Confirm content renders correctly to anonymous visitors.

### 8.4 Expected vs Actual

| Test | Expected | Actual |
| --- | --- | --- |
| Draft save | No error; status = Draft |  |
| Publish | Status = Published; version snapshot |  |
| Public view | Page visible anonymously; correct content |  |
| RLS | Only active admins or service_role mutate CMS tables |  |

### 8.5 Edge Cases
- Verify that a Draft page is **not** accessible at its public URL.
- As a non-admin (student), attempt to call CMS CRUD API endpoints (e.g., via DevTools) → RLS + API should refuse writes.
- Confirm that published content remains accessible even if the admin who created it is later suspended (RLS is based on snapshots, not creator status).

---

## 9. Attendance, Exams & Marks APIs (Admin Side)

### 9.1 Objective
Confirm that admin operations on attendance and marks work correctly and data is consistent with student views.

### 9.2 Pre‑requisites
- Seeded attendance, exams, and marks.
- Admin with `manage_attendance` and `manage_exams` (ops_admin or owner_admin).

### 9.3 Steps — Attendance

1. Login as `ops@bansalclasses.com`.
2. Go to `/admin/attendance`.
3. Select batch “JEE-A (Pinnacle)” and a date from the last 7 days.
4. Verify list of students and their existing status.
5. Modify attendance for one date:
   - Mark Arjun “absent” for a specific day.
   - Save.
6. Login as Arjun and check his dashboard:
   - Attendance for that date should now show “Absent”.
7. Revert change to present for cleanup.

### 9.4 Steps — Marks

1. As same ops_admin or owner_admin, open `/admin/exams`.
2. Select Unit Test 1 — Mechanics.
3. Open marks entry screen.
4. Modify Priya’s marks slightly (e.g., from 147 → 150).
5. Save and confirm:
   - Student dashboard for Priya shows updated marks.
   - Any aggregated stats (percentages, ranking) update accordingly.

### 9.5 Expected vs Actual

| Area | Expected | Actual |
| --- | --- | --- |
| Attendance update | Changes reflected in student view |  |
| Marks update | Changes reflected in student view |  |
| Constraints | Marks do not exceed max_marks, validations hold |  |

### 9.6 Edge Cases
- Mark a student absent in one subject only (if subject‑level attendance UI exists).
- Try to enter marks > `max_marks` → server/client validation should reject.

---

## 10. Fees & Payments Module

### 10.1 Objective
Validate fee installment states, payment request flow, and admin approval/rejection.

### 10.2 Pre‑requisites
- Seeded `fee_installments` as per `seed.sql`.

### 10.3 Steps

1. As Arjun:
   - Go to Fees tab.
   - Click “Request Payment” on an UNPAID installment (if UI supports).
2. As Owner Admin:
   - Visit fee approval queue.
   - See Priya’s Q1 installment with `REQUESTED` status from seed.
   - Approve Priya’s installment.
   - Reject Arjun’s new request (if you created one).
3. Verify in DB (optional):
   - `status` and `payment_request_status` change correctly.

### 10.4 Expected vs Actual

| Test | Expected | Actual |
| --- | --- | --- |
| Student request | Sets `payment_request_status = 'REQUESTED'` |  |
| Admin approval | `status = 'PAID'`, request cleared |  |
| Admin rejection | `status = 'UNPAID'`, `payment_request_status` reset, reason saved |  |

### 10.5 Edge Cases
- Attempt duplicate requests on the same installment → should not create multiple queue entries.
- Ensure read-only admin cannot approve/reject fees.

---

## 11. Grievances Module

### 11.1 Objective
Ensure students can raise grievances and admins can triage them, with RLS intact.

### 11.2 Pre‑requisites
- Seeded `grievances` for Arjun and Priya.

### 11.3 Steps

1. Login as Arjun.
2. Go to Grievances section:
   - Confirm only his attendance grievance is visible.
3. Submit a new grievance (e.g., category “fee”).
4. Login as ops_admin or owner_admin.
5. View grievances list:
   - See both seeded grievances and Arjun’s new one.
   - Change status of one grievance (e.g., from open → in_review, or in_review → resolved).

### 11.4 Expected vs Actual

| Test | Expected | Actual |
| --- | --- | --- |
| Student view | Only own grievances |  |
| Admin view | All grievances |  |
| Status change | Persisted and reflected in student view |  |

### 11.5 Edge Cases
- Student tries to edit or delete a grievance after status becomes “resolved” → either blocked or handled per your policy.
- Student attempts to access another student’s grievance via URL manipulation → RLS should block.

---

## 12. Security & RLS Tests

### 12.1 Objective
Validate row‑level security and input hardening.

### 12.2 Pre‑requisites
- Supabase REST endpoint accessible.
- Browser DevTools or curl.

### 12.3 RLS: Students Table

1. Login as Arjun; open DevTools → Network.
2. Find any Supabase REST call initiated by student dashboard.
3. Copy `Authorization: Bearer <token>` header.
4. Run:

```bash
curl "https://<PROJECT_REF>.supabase.co/rest/v1/students?select=*" \
  -H "Authorization: Bearer <ARJUN_TOKEN>" \
  -H "apikey: <ANON_KEY>"
