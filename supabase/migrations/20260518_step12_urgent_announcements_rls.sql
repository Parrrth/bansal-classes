-- Step 12: urgent announcements hardening
-- Ensures public/student reads are allowed for active, non-expired rows,
-- while admin writes remain authenticated through API routes.

alter table public.urgent_announcements enable row level security;

create policy if not exists urgent_announcements_public_read
on public.urgent_announcements
for select
using (
  is_active = true
  and (
    expires_at is null
    or expires_at > now()
  )
);

-- Authenticated admins can still manage rows through the server-side API
-- using service-role or authenticated checks there, so we do not expose
-- broad client-side write policies here.

create index if not exists idx_urgent_announcements_active_expires
on public.urgent_announcements (is_active, expires_at desc, created_at desc);
