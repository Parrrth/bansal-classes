# Bansal Classes – Setup Guide

## First-time setup for a new institute

### 1. Create Supabase project
- Go to https://supabase.com → New Project
- Note your **Project URL**, **Anon Key**, and **Service Role Key**

### 2. Run migrations
In Supabase SQL Editor, paste and run `scripts/master-migration.sql`
Then run `scripts/seed.sql`

### 3. Create admin user
- In Supabase → Authentication → Users → Add User
- Enter admin email + password, confirm email
- Copy the UUID from the users list
- Run in SQL Editor:
```sql
INSERT INTO public.users (auth_user_id, name, email, role, force_password_reset, is_temp_password)
VALUES ('<paste-uuid-here>', 'Admin Name', 'admin@email.com', 'admin', false, false);
```

### 4. Set environment variables
Create `.env.local` in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 5. Deploy
```bash
npm install
npm run dev        # local
# or deploy to Vercel — add env vars in Vercel dashboard
```

### 6. Configure branding
- Login as admin → Settings
- Set institute name, address, phone, email, academic year
- Upload logo URL (use Supabase Storage or any CDN)
- Toggle feature flags as needed

### 7. Add students
- Admin → Students → Add Student
- Enter their details and email address
- The student receives a temporary password by email and must change it on first login

### 8. Test student login
- Login with student email + temp password
- Confirm force-password-reset screen appears
- Set new password → redirected to student dashboard

## Several institutes, one website

Each institute gets its own address: `xyz.yoursite.com`, where `xyz` is the web address chosen in
the Institutes page. The main address (`yoursite.com`) shows the oldest institute.

1. Run `supabase/migrations/20261228_institute_addresses.sql` in the Supabase SQL Editor.
2. At your domain provider, point both `yoursite.com` and `*.yoursite.com` to your hosting.
   The hosting needs an HTTPS certificate that covers `*.yoursite.com`.
3. Set these environment variables and redeploy:
   ```env
   ROOT_DOMAIN=yoursite.com
   NEXT_PUBLIC_SITE_URL=https://yoursite.com
   NEXT_PUBLIC_APP_URL=https://yoursite.com
   ```
4. In Supabase → Authentication → URL Configuration, set the Site URL to `https://yoursite.com` and add
   `https://yoursite.com/**` and `https://*.yoursite.com/**` as redirect URLs.
5. On your own server, the web server in front of the app must pass the visitor's address on
   (nginx: `proxy_set_header Host $host;`).

Until `ROOT_DOMAIN` is set, every address shows the main institute.
To try it on your computer, open `http://xyz.localhost:3000`.

## Email (needed for all logins)

New students and admins get a temporary password by email, and "Forgot password" sends a link. Both need an SMTP
account from any email provider. Set these environment variables and redeploy:

```env
SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
MAIL_FROM=noreply@yoursite.com
```

`MAIL_FROM` must be an address your provider has verified. Until these are set, students can still be
added, but their login details are not sent. Send them later from Accounts → "Send new login details".

Admins cannot be invited, and institutes cannot be created, until email works.

## Who is who

| Role | Can do |
|---|---|
| Platform team (us) | Create institutes and their superadmin, send a superadmin a new password (Institutes page) |
| Superadmin, one per institute | Everything inside their own institute, never another one |
| Other admins | What their role and permissions allow. Managed on the Admin Team page |

Run `supabase/migrations/20261230_admin_accounts.sql` before deploying the version that needs it. It puts the
superadmin of the oldest institute on the platform team. The list can only be changed in the SQL Editor:

```sql
INSERT INTO public.platform_owners (admin_id) SELECT id FROM public.admins WHERE email = 'someone@example.com';
DELETE FROM public.platform_owners WHERE admin_id = (SELECT id FROM public.admins WHERE email = 'someone@example.com');
```

### A superadmin forgot their password

Institutes page → "Send new temporary password". If you are locked out yourself, or email is down, set a
temporary one in the SQL Editor. They must replace it when they sign in:

```sql
UPDATE auth.users SET encrypted_password = extensions.crypt('a-long-temporary-password', extensions.gen_salt('bf'))
WHERE id = (SELECT auth_user_id FROM public.admins WHERE email = 'superadmin@example.com');
UPDATE public.admins SET must_change_password = true WHERE email = 'superadmin@example.com';
```

### Closing or deleting an institute

On the Institutes page:

- **Make inactive** closes the institute's website, application form and every login. All its data stays, for as
  long as you like. "Make active" brings everything back.
- **Delete permanently** appears once an institute is inactive. **It cannot be undone**: its admins, students, logins,
  fees, payments, results, pages and uploaded files all go with it.

The main (oldest) institute and the one the platform team signs in through cannot be closed or deleted.
Run `supabase/migrations/20270101_institute_status.sql` once for this.

### Is every institute's data separate?

All institutes share the same tables, and every row carries the id of its institute (`tenant_id`). To check that nothing is
mixed up, run `supabase/checks/institute_separation.sql` in the SQL Editor. It only reads.

No table can be read without signing in (`supabase/migrations/20270102_close_public_access.sql`). Public pages go through
the app's server. Signed-in students read only their own records, and admins save only what their permissions allow
(`supabase/migrations/20270103_clear_access_rules.sql`). `supabase/checks/access_rules.sql` lists the rules.
A page that reads or saves a table directly from the browser in a new way needs a rule there first.
