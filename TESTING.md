# TESTING.md — Bansal Classes Platform QA Playbook

> **Version:** 1.0 | **Date:** May 2026  
> **Purpose:** End-to-end QA pass before commercial sale. Follow this guide top-to-bottom.

---

## 1. Pre-Test Setup Checklist

Before running any test, confirm:

- [ ] `seed.sql` has been executed in Supabase SQL Editor with no errors
- [ ] All 6 auth users have been created in **Supabase Dashboard → Auth → Users** with password `TestPass123!`
- [ ] `auth_user_id` columns have been linked (UPDATE statements at bottom of `seed.sql`)
- [ ] Vercel deployment is live at `bansal-classes-beta.vercel.app`
- [ ] No Vercel build errors (green checkmark in dashboard)
- [ ] `npx tsc --noEmit` passes locally with 0 errors

---

## 2. Credentials Matrix

| Role | Email | Password | Expected Landing Page |
|---|---|---|---|
| **Superadmin** | `superadmin@bansalclasses.com` | `TestPass123!` | `/admin/superadmin` — Platform command center |
| **Owner Admin** | `admin@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` — Full admin dashboard |
| **Content Admin** | `content@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` — CMS & announcements only |
| **Ops Admin** | `ops@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` — Students, fees, attendance |
| **Read-Only Admin** | `readonly@bansalclasses.com` | `TestPass123!` | `/admin/dashboard` — View-only |
| **Student (Arjun)** | `arjun.sharma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| **Student (Priya)** | `priya.verma@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| **Student (Rohit)** | `rohit.gupta@student.bansalclasses.com` | `TestPass123!` | `/student/dashboard` |
| **Inactive Student** | `kavya.nair@student.bansalclasses.com` | `TestPass123!` | Should show "Account Inactive" block screen |
| **Suspended Admin** | `suspended@bansalclasses.com` | `TestPass123!` | Should be blocked at login / show suspended state |

---

## 3. Feature Checklists

### 3.1 Public Landing Page (`/`)

- [ ] Page loads with Bansal Classes branding (name, logo, colors from `tenant_settings`)
- [ ] Marquee scrolling text visible
- [ ] "Admissions Open" badge visible (green badge in hero + navbar)
- [ ] `AnnouncementBanner` shows the **info** urgent announcement ("Admissions Open")
- [ ] `AnnouncementBanner` shows the **warning** announcement ("System Maintenance Tonight")
- [ ] Expired banner (EXPIRED: Old Notice) is **NOT** visible
- [ ] Dismiss (×) button on banner works — banner disappears
- [ ] Hero title reads "Bansal Classes"
- [ ] 6 feature cards visible (all features enabled in tenant_settings)
- [ ] "Student Portal →" and "Admin Portal →" buttons route correctly
- [ ] Footer shows phone, email, address from DB
- [ ] Page is fully responsive at 375px (mobile)

### 3.2 Portal / Auth (`/portal`)

- [ ] Two tabs visible: Student | Admin
- [ ] Student tab: login with `arjun.sharma@student.bansalclasses.com` → lands on student dashboard
- [ ] Admin tab: login with `admin@bansalclasses.com` → lands on admin dashboard
- [ ] Invalid credentials show error toast / message
- [ ] Inactive student (`kavya.nair@...`) sees a blocked/inactive state, NOT the dashboard
- [ ] Suspended admin (`suspended@...`) cannot access dashboard

### 3.3 Student Dashboard (`/student/dashboard`)

**Logged in as: Arjun Sharma**

- [ ] Student name "Arjun Sharma" visible in header/greeting
- [ ] Batch displayed: "JEE-A (Pinnacle)"
- [ ] Student code: "BC2526001"

**Attendance:**
- [ ] Last 7 days of records visible
- [ ] Present/Absent badges render correctly
- [ ] Priya Verma shows absent on Wednesday slots
- [ ] Attendance percentage calculated correctly

**Exams & Marks:**
- [ ] Unit Test 1 result visible (162/180 for Arjun — `results_published = true`)
- [ ] Minor Test 1 NOT visible (`results_published = false`)
- [ ] Rohit's absent record shows "AB" or "Absent" badge

**Fee Status:**
- [ ] Installment 1 (₹5,000) → PAID ✅
- [ ] Installment 2 (₹25,000) → PAID ✅
- [ ] Installment 3 (₹25,000) → UNPAID 🔴 (due Oct 15)
- [ ] Payment request button available on unpaid installments
- [ ] Priya's Q1 fee shows REQUESTED status (pending approval)

**Timetable:**
- [ ] JEE-A timetable shows Mon/Tue/Wed slots
- [ ] Faculty names and room numbers visible

**Announcements:**
- [ ] JEE Advanced 2025 Results announcement visible
- [ ] Fee Reminder visible
- [ ] Draft announcement NOT visible
- [ ] Pinned announcements at top

**Grievances:**
- [ ] Student can see their own grievance (attendance complaint)
- [ ] Cannot see other students' grievances ← RLS test

### 3.4 Admin Dashboard (`/admin/dashboard`)

**Logged in as: admin@bansalclasses.com**

- [ ] Student list shows all 5 active students (Kavya shown as Inactive)
- [ ] Batch filter works
- [ ] Student detail shows all tabs: Profile, Attendance, Marks, Fees
- [ ] Fee approval queue shows Priya's REQUESTED installment
- [ ] Approve fee → status changes to PAID in real time
- [ ] Reject fee → reverts to UNPAID with rejection reason

**Announcements:**
- [ ] Published announcements visible with Edit/Delete
- [ ] Draft announcement visible (flagged as Draft)
- [ ] Publish draft → appears on student dashboard

**Urgent Banners:**
- [ ] 2 active banners shown (info + warning)
- [ ] Expired banner shown with "Expired" badge
- [ ] Deactivate banner → disappears from public landing

**Settings:**
- [ ] All tenant_settings fields load correctly
- [ ] Save button works without error

### 3.5 Role-Based Access Control (RBAC)

| Test | User | Expected |
|---|---|---|
| Access `/admin/students` | Content Admin | ❌ Blocked |
| Access `/admin/fees` | Content Admin | ❌ Blocked |
| Access `/admin/announcements` | Content Admin | ✅ Full access |
| Access `/admin/students` | Ops Admin | ✅ Full access |
| Access `/admin/settings` | Ops Admin | ❌ Blocked |
| Access `/admin/superadmin` | Owner Admin | ❌ Blocked |
| Any page | Suspended Admin | ❌ Blocked at auth layer |

### 3.6 Superadmin Panel (`/admin/superadmin`)

- [ ] Admin list shows all 6 seeded admins
- [ ] Suspended admin shows with "Suspended" badge
- [ ] Can re-activate suspended admin
- [ ] Can change role of content_admin
- [ ] Audit log shows role change immediately

**Audit Log Dashboard:**
- [ ] 5 seeded audit log entries visible
- [ ] Filter by action_type works
- [ ] Filter by date range works
- [ ] Row click shows metadata details

### 3.7 CMS Pages (`/admin/cms`)

- [ ] CMS page list loads (intentionally empty — test Create yourself)
- [ ] Create new page → slug auto-generates from title
- [ ] Save as draft → status shows Draft
- [ ] Publish → status changes to Published
- [ ] Public URL `/pages/[slug]` renders published content

---

## 4. Edge Cases & Stress Tests

### 4.1 Empty / Missing Data States

| Scenario | How to Test | Expected |
|---|---|---|
| No urgent banners active | Deactivate all banners in admin | No banner shown (no empty div) |
| Student with no marks | Login as Dev Singh (Dropper batch, no exams) | Exams tab shows empty state |
| Student with no attendance | Login as Dev Singh | Attendance shows empty state |
| Batch with no timetable | View Foundation XI batch | "No schedule added yet" |
| Admin with no permissions | Login as read_only | All action buttons hidden |

### 4.2 Loading States

- [ ] Student dashboard shows skeleton loaders while data fetches
- [ ] Admin student list shows skeleton while loading
- [ ] Announcement banner has fade-in animation (not jarring pop)

### 4.3 Responsive Breakpoints

| Width | Device | Key Checks |
|---|---|---|
| 375px | iPhone SE | Nav collapses, cards stack, banner wraps |
| 768px | iPad | 2-column layout |
| 1024px | Laptop | Sidebar appears in admin |
| 1280px+ | Desktop | Full layout, 3-column feature grid |

### 4.4 RLS Cross-Tenant Isolation Test

> **Critical for commercial deployment**

1. Login as Arjun Sharma in browser
2. Open DevTools → Network → find a Supabase REST call
3. Copy `Authorization: Bearer <token>` header value
4. Run in terminal:

```bash
curl "https://<PROJECT_REF>.supabase.co/rest/v1/students?select=*" \
  -H "Authorization: Bearer <ARJUN_TOKEN>" \
  -H "apikey: <ANON_KEY>"
```

**Expected:** Only Arjun's own record returns.  
**If ALL students return → RLS is broken 🚨 — do not ship until fixed.**

---

## 5. Intentionally Left Empty — Test These Yourself

| Feature | Location | What to Test |
|---|---|---|
| Create Announcement | `/admin/announcements/new` | Fill fields, set expiry, publish |
| Create Urgent Banner | `/admin/banners/new` | All 3 severity levels, both targets |
| Add New Student | `/admin/students/new` | Assign batch, set fees |
| Create Exam | `/admin/exams/new` | Multi-subject exam setup |
| Enter Marks | `/admin/exams/[id]/marks` | Bulk mark entry + absent toggle |
| Add Resource | `/admin/resources/upload` | PDF upload, assign to batch |
| Create CMS Page | `/admin/cms/new` | Rich content, publish, view live |
| Mark Attendance | `/admin/attendance` | Batch date picker, present/absent |
| Create Timetable Entry | `/admin/timetable/new` | Day, time, subject, faculty |

---

## 6. Commercial Readiness Sign-Off Checklist

Before handing off to a client institute:

- [ ] Test auth users deleted from Supabase Auth
- [ ] `tenant_settings` updated with client's name, logo, colors, contact
- [ ] Client's admin user created with `owner_admin` role
- [ ] RLS cross-tenant isolation test passed
- [ ] Vercel env vars confirmed: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- [ ] Custom domain (if any) configured in Vercel
- [ ] No hardcoded institute-specific strings outside `tenant_settings`
- [ ] `npx tsc --noEmit` passes with 0 errors
- [ ] Vercel build is green

---

## 7. Quickstart Test Sequence (10-minute pass)

```
1.  Public page     → bansal-classes-beta.vercel.app
2.  Banner visible  → 2 urgent announcements (info + warning)
3.  Admin login     → admin@bansalclasses.com / TestPass123!
4.  Student list    → 5 active + 1 inactive
5.  Student detail  → Arjun Sharma → all 4 tabs
6.  Fee approval    → Approve Priya's Q1 fee
7.  Audit log       → Entry appears for fee approval
8.  Student login   → arjun.sharma@... / TestPass123!
9.  Verify marks    → 162/180 Unit Test 1
10. Superadmin      → superadmin@... / TestPass123!
11. Reactivate      → Suspended Admin account
12. RLS test        → curl with student token (Section 4.4)
```

---

*Last updated: May 2026 | Maintained by: Platform Developer*
