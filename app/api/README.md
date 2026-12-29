# API Namespace Architecture

> **H-7 audit fix** — Documents the intentional split between `/api/student` and `/api/students`.

These two namespaces are **not duplicates**. They serve completely different callers with different auth scopes.

---

## `/api/student/*` — Student-facing routes

Called by **logged-in students** from the student dashboard (`/dashboard/student/*`).
All routes verify the caller is an active student. Data is scoped to the calling student only.

| Route | Method | Called by | Purpose |
|---|---|---|---|
| `/api/student/profile` | GET / PATCH | Student dashboard | Read & update own profile |
| `/api/student/upcoming-exams` | GET | Exams page | Fetch upcoming exams for student's batch |
| `/api/student/request-payment` | POST | Fees page | Submit payment request for an installment |
| `/api/student/resources` | GET | Resources page | List resources available to student's batch |
| `/api/student/announcements` | GET | Announcements page | List announcements for student's batch |
| `/api/auth/change-password` | POST | Change-password pages (students and admins) | Change own password and clear `must_change_password` |

---

## `/api/students/*` — Admin CRUD routes

Called by **logged-in admins** from the admin dashboard (`/dashboard/admin/*`).
All routes verify the caller has an active admin row. Data is operated on by student ID.

| Route | Method | Called by | Purpose |
|---|---|---|---|
| `/api/students/[id]` | PATCH | Admin students page | Update specific student fields (whitelist-guarded) |

---

## Why not merge them?

- Auth model is different: student routes auth against `students` table, admin routes auth against `admins` table.
- Data scope is different: student routes are self-scoped; admin routes are cross-student.
- Merging would require every route to branch on caller type — more complexity, not less.

**Do not consolidate these namespaces.**
