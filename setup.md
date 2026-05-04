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
- Enter name, email, temporary password
- Student receives credentials and must change password on first login

### 8. Test student login
- Login with student email + temp password
- Confirm force-password-reset screen appears
- Set new password → redirected to student dashboard