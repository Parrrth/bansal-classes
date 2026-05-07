# 🧪 TESTING GUIDE — Coaching Institute Management System
### Last Updated: May 7, 2026
### Site: https://bansal-classes-beta.vercel.app
### Run this BEFORE writing migration SQL. Fix all failures first.

---

## 🔐 Test Accounts

| Role | Email | Password | Notes |
|---|---|---|---|
| Admin | choudharyparth21@gmail.com | *(your password)* | Primary admin |
| Admin | admin@bansalclasses.com | *(your password)* | Secondary admin |
| Student | *(login_email from students table)* | *(generated or reset password)* | Any enabled student |

> 💡 To find a student login: Admin → Student Accounts → pick any student with status "Enabled" → note their login email.

---

## ✅ TEST ORDER
Run tests exactly in this order. Each section depends on the previous.

---

## 🟣 BLOCK 1 — Public Landing Page
> URL: https://bansal-classes-beta.vercel.app

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 1.1 | Open `/` without being logged in | Landing page loads (NOT a spinner, NOT a redirect) | yes |
| 1.2 | Check navbar | Shows institute name + logo (or initial letter) | |
| 1.3 | Check hero section | Gradient background, institute name large, 2 CTA buttons | |
| 1.4 | Check Features section | 6 cards: Attendance, Exams, Fees, Timetable, Resources, Announcements | |
| 1.5 | Check Portal Cards section | Student card (green) + Admin card (colored) | |
| 1.6 | Check Footer | Shows address / phone / email from settings | |
| 1.7 | Click "Student Portal →" card | Goes to `/login/student` | |
| 1.8 | Go back, click "Admin Portal →" card | Goes to `/login` | |
| 1.9 | Test on mobile width (resize browser to ~390px) | All sections stack properly, no overflow | |

---

## 🔵 BLOCK 2 — Authentication

### 2A — Admin Login
| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 2.1 | Go to `/login`, enter wrong password | Error message shown, no crash | |
| 2.2 | Login with correct admin credentials | Redirects to `/dashboard/admin` | |
| 2.3 | Check browser tab title | Shows institute name (e.g. "Bansal Classes") | |
| 2.4 | Check sidebar | Shows institute name at top | |
| 2.5 | Hard refresh (`Cmd+Shift+R`) on `/dashboard/admin` | Stays on admin dashboard, no flicker/redirect | |
| 2.6 | Click Logout | Redirects to `/login` | |

### 2B — Student Login
| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 2.7 | Go to `/login/student`, enter wrong password | Error message shown | |
| 2.8 | Login with a valid student account | Redirects to `/dashboard/student` | |
| 2.9 | Hard refresh on `/dashboard/student` | Stays on student dashboard | |
| 2.10 | Student tries to visit `/dashboard/admin` manually | Redirected away (to student dashboard or login) | |
| 2.11 | Logout as student | Redirects to `/login` (or `/login/student`) | |

### 2C — Password Reset
| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 2.12 | Click "Forgot password" on admin login | Email sent, no error | |
| 2.13 | Open reset link from email | `/reset-password` page loads properly | |

---

## 🟢 BLOCK 3 — Admin Dashboard
> Login as Admin first. URL: `/dashboard/admin`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 3.1 | Admin dashboard loads | Shows stat cards (total students, batches, etc.) | |
| 3.2 | "Recent Students" section | Shows last few added students | |
| 3.3 | "Upcoming Exams" section | Shows exams if any exist | |
| 3.4 | "Overdue Fees" section | Shows overdue installments | |
| 3.5 | Quick Action buttons | All links are clickable, navigate correctly | |

---

## 🟢 BLOCK 4 — Students Management
> URL: `/dashboard/admin/students`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 4.1 | Page loads | Table of students shown | |
| 4.2 | Filter by batch (dropdown) | List filters correctly | |
| 4.3 | Search by name | Filters list live | |
| 4.4 | Click "Add Student" | Form opens | |
| 4.5 | Add a new student (fill name, email, batch, student code) | Student appears in list | |
| 4.6 | Edit that student (change name) | Change saved, reflected in list | |
| 4.7 | Delete that student | Removed from list, no console error | |
| 4.8 | CSV Import — download sample CSV | Sample CSV downloads correctly | |
| 4.9 | CSV Import — upload a valid CSV | Students imported, shown in list | |

---

## 🟢 BLOCK 5 — Batches
> URL: `/dashboard/admin/batches`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 5.1 | Page loads | Existing batches shown | |
| 5.2 | Create new batch (e.g. "Test Batch") | Appears in list immediately | |
| 5.3 | Edit batch name | Updated in list | |
| 5.4 | Toggle batch active/inactive | Status changes | |
| 5.5 | Delete "Test Batch" | Removed from list | |

---

## 🟢 BLOCK 6 — Attendance
> URL: `/dashboard/admin/attendance`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 6.1 | Page loads | Date picker + batch selector visible | |
| 6.2 | Select a batch → student list loads | All students of that batch appear | |
| 6.3 | Mark some Present, some Absent | Checkboxes/toggles respond | |
| 6.4 | Click Save | Success message shown | |
| 6.5 | Change date and come back to same date | Previously saved attendance pre-filled | |
| 6.6 | Select a date with no data | Empty state shown (not an error) | |

---

## 🟢 BLOCK 7 — Exams & Marks
> URL: `/dashboard/admin/exams`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 7.1 | Page loads | List of exams shown | |
| 7.2 | Create new exam (name, date, batch) | Appears in list | |
| 7.3 | Open exam → Add subjects (e.g. Maths, Physics) | Subjects saved | |
| 7.4 | Enter marks for a student manually | Marks saved, no error | |
| 7.5 | CSV marks upload | Upload succeeds, marks appear | |
| 7.6 | Delete exam | Removed from list | |

---

## 🟢 BLOCK 8 — Fees
> URL: `/dashboard/admin/fees`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 8.1 | Page loads | Shows students with fee installments | |
| 8.2 | Select a student → installments shown | List of installments with due dates + status | |
| 8.3 | Add new installment (amount + due date) | Appears in list | |
| 8.4 | Mark installment as Paid | Status changes to "paid" | |
| 8.5 | Edit installment amount | Updated correctly | |
| 8.6 | Delete installment | Removed | |

---

## 🟢 BLOCK 9 — Timetable
> URL: `/dashboard/admin/timetable`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 9.1 | Page loads | Timetable entries shown (or empty state) | |
| 9.2 | Add a timetable entry (day, time, subject, batch) | Entry appears | |
| 9.3 | Edit entry | Updated | |
| 9.4 | Delete entry | Removed | |

---

## 🟢 BLOCK 10 — Resources
> URL: `/dashboard/admin/resources`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 10.1 | Page loads | List of uploaded files shown | |
| 10.2 | Upload a PDF file | Appears in list with name | |
| 10.3 | Delete resource | Removed from list | |

---

## 🟢 BLOCK 11 — Announcements
> URL: `/dashboard/admin/announcements`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 11.1 | Page loads | Existing announcements shown | |
| 11.2 | Create new announcement (title + body) | Appears in list | |
| 11.3 | Edit announcement | Updated | |
| 11.4 | Delete announcement | Removed | |

---

## 🟢 BLOCK 12 — Student Accounts
> URL: `/dashboard/admin/student-accounts`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 12.1 | Page loads | List of students with login status | |
| 12.2 | Enable login for a student (if disabled) | Status changes to "Enabled" | |
| 12.3 | Reset student password | Success message, new temp password shown | |
| 12.4 | Disable student login | Status changes to "Disabled" | |

---

## 🟢 BLOCK 13 — Institute Settings
> URL: `/dashboard/admin/settings`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 13.1 | Page loads | Form pre-filled with current tenant_settings | |
| 13.2 | Change institute name → Save | Sidebar name updates WITHOUT page reload | |
| 13.3 | Check browser tab | Tab title also updated | |
| 13.4 | Change it back to original name → Save | Restored correctly | |
| 13.5 | Upload a logo image | Logo appears in navbar + sidebar | |
| 13.6 | Change primary color → Save | Color reflects in UI (sidebar, buttons) | |

---

## 🟡 BLOCK 14 — Student Portal
> Logout as Admin. Login as Student.

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 14.1 | Student dashboard loads | Shows attendance %, upcoming exams, overdue fees | |
| 14.2 | Attendance page | Shows own attendance calendar/list | |
| 14.3 | Exams page | Shows own marks per exam + line chart | |
| 14.4 | Fees page | Shows own installments + paid/unpaid status | |
| 14.5 | Timetable page | Shows timetable for student's batch | |
| 14.6 | Resources page | List of uploaded resources | |
| 14.7 | Click download on a resource | PDF downloads / opens | |
| 14.8 | Announcements page | Shows all announcements | |
| 14.9 | Change Password page | Can change password, success message shown | |
| 14.10 | Student tries to visit `/dashboard/admin` | Redirected away | |

---

## 🔴 BLOCK 15 — Subjects Management
> URL: `/dashboard/admin/subjects`

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 15.1 | Page loads | Subject list shown | |
| 15.2 | Add a new subject | Appears in list | |
| 15.3 | Delete subject | Removed | |

---

## 📱 BLOCK 16 — Mobile Responsiveness
> Resize browser to ~390px width OR use DevTools device mode (iPhone 14)

| # | Test | Expected Result | Pass? |
|---|---|---|---|
| 16.1 | Landing page on mobile | Hero, cards, footer stack correctly | |
| 16.2 | Admin login page on mobile | Form centered, usable | |
| 16.3 | Student dashboard on mobile | Bottom nav visible, cards stack | |
| 16.4 | Admin sidebar on mobile | Sidebar collapses / hamburger works | |
| 16.5 | Attendance page on mobile | Usable without horizontal scroll | |
| 16.6 | Exams marks table on mobile | Horizontally scrollable if needed | |

---

## 🚨 HOW TO REPORT A FAILURE
When something fails, note:
1. **Block # and Test #** (e.g. "6.5")
2. **What happened** (e.g. "spinner keeps spinning", "404 error", "wrong data")
3. **Screenshot** if possible

Report to AI → it will fix immediately before we proceed to migration SQL.

---

## 📊 PROGRESS TRACKER

| Block | Module | Status |
|---|---|---|
| 1 | Landing Page | ⬜ Not tested |
| 2 | Authentication | ⬜ Not tested |
| 3 | Admin Dashboard | ⬜ Not tested |
| 4 | Students | ⬜ Not tested |
| 5 | Batches | ⬜ Not tested |
| 6 | Attendance | ⬜ Not tested |
| 7 | Exams & Marks | ⬜ Not tested |
| 8 | Fees | ⬜ Not tested |
| 9 | Timetable | ⬜ Not tested |
| 10 | Resources | ⬜ Not tested |
| 11 | Announcements | ⬜ Not tested |
| 12 | Student Accounts | ⬜ Not tested |
| 13 | Settings | ⬜ Not tested |
| 14 | Student Portal | ⬜ Not tested |
| 15 | Subjects | ⬜ Not tested |
| 16 | Mobile | ⬜ Not tested |

---

## ⏭️ AFTER ALL BLOCKS PASS
Once every block is ✅:
1. Capture final Supabase schema → write `migration.sql`
2. Write `SETUP.md` (client deployment guide)
3. Update `COACHING_SYSTEM_CONTEXT_v2.md` with final status
4. Product is ready to sell 🎉
