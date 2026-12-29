# Route Architecture: `/app/admin/*` vs `/app/dashboard/admin/*`

> **L-4 audit fix** — Documents the intentional separation between these two route trees.

## Why two `/admin` route areas exist

This is **intentional** and the separation maps to two distinct user roles:

### `/app/admin/*` — Platform-level (Superadmin / Power Admin)

These routes are restricted to platform-level staff. They operate **across all institutes**
or deal with platform-configuration concerns that should not be exposed to regular
per-institute admins.

| Route | Purpose | Access |
|---|---|---|
| `/admin/cms` | CMS page builder for public landing pages | Platform admin |
| `/admin/cms/[pageId]` | Edit individual CMS page blocks | Platform admin |
| `/admin/superadmin` | Institutes: create them, manage their one superadmin | Platform team (`platform_owners`) |
| `/admin/superadmin/create-institute` | New institute wizard | Platform team (`platform_owners`) |
| `/admin/announcements` | Platform-wide announcements (visible across institutes) | Platform admin |
| `/admin/settings` | Platform-level settings (global defaults, platform config) | Platform admin |
| `/admin/team` | Admins of the signed-in admin's own institute | `can_manage_admins` |

### `/app/dashboard/admin/*` — Per-institute Admin (Institute Owner / Admin)

These routes are accessible to the institute-level admin user.
All data is **scoped to the signed-in institute** via `tenant_id` / RLS.

| Route | Purpose |
|---|---|
| `/dashboard/admin` | Institute dashboard with stats |
| `/dashboard/admin/students` | Student management |
| `/dashboard/admin/batches` | Batch management |
| `/dashboard/admin/attendance` | Attendance tracking |
| `/dashboard/admin/exams` | Exam + results management |
| `/dashboard/admin/fees` | Fee installment management |
| `/dashboard/admin/timetable` | Weekly timetable |
| `/dashboard/admin/announcements` | Institute-scoped announcements |
| `/dashboard/admin/resources` | Study resources + folders |
| `/dashboard/admin/grievances` | Student grievances |
| `/dashboard/admin/settings` | Per-institute settings (branding, feature flags, etc.) |

## Guard strategy

- `/admin/*` routes are protected by `app/admin/layout.tsx` which checks for platform-admin
  permissions via `useAdminPermissions()`. `superadmin` sub-routes additionally require the
  `superadmin` JWT claim.
- `/dashboard/admin/*` routes are protected by `app/dashboard/admin/layout.tsx` which
  validates the standard `admin` role JWT claim.
- **Middleware-level guard** (H-6 from audit) should be added to enforce `/admin/superadmin`
  at the edge before the layout even renders.

## Summary

These are **not duplicates** — they are separate concerns. Do not consolidate them.
