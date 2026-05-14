-- ============================================================
-- Step 3: CMS RLS Policies + Seed
-- Applied to: mtlsovrvhftdbdbgctik (bansal-classes / Parth Classes)
-- Safe to re-run: all statements are idempotent
-- ============================================================
-- NOTE: admins table has NO tenant_id column.
-- RLS is scoped by auth.uid() matching admins.auth_user_id.
-- ============================================================

-- 1. Enable RLS
alter table public.cms_pages enable row level security;
alter table public.cms_page_versions enable row level security;

-- 2. Drop stale policies before recreating (idempotent)
drop policy if exists "admins_manage_cms_pages"               on public.cms_pages;
drop policy if exists "admins_manage_cms_versions"            on public.cms_page_versions;
drop policy if exists "public_read_published_pages"           on public.cms_pages;
drop policy if exists "public_read_published_versions"        on public.cms_page_versions;
drop policy if exists "service_role_full_access_cms_pages"    on public.cms_pages;
drop policy if exists "service_role_full_access_cms_versions" on public.cms_page_versions;

-- 3. Service role full bypass (used by cmsData.ts saveDraft / publishPage / rollback)
create policy "service_role_full_access_cms_pages"
  on public.cms_pages for all
  to service_role
  using (true)
  with check (true);

create policy "service_role_full_access_cms_versions"
  on public.cms_page_versions for all
  to service_role
  using (true)
  with check (true);

-- 4. Active admins can read/write all CMS pages
create policy "admins_manage_cms_pages"
  on public.cms_pages for all
  to authenticated
  using (
    exists (
      select 1 from public.admins a
      where a.auth_user_id = auth.uid()
        and a.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admins a
      where a.auth_user_id = auth.uid()
        and a.is_active = true
    )
  );

create policy "admins_manage_cms_versions"
  on public.cms_page_versions for all
  to authenticated
  using (
    exists (
      select 1 from public.admins a
      where a.auth_user_id = auth.uid()
        and a.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admins a
      where a.auth_user_id = auth.uid()
        and a.is_active = true
    )
  );

-- 5. Public (anon + authenticated) can read published pages and published version snapshots
create policy "public_read_published_pages"
  on public.cms_pages for select
  to anon, authenticated
  using (status = 'published');

create policy "public_read_published_versions"
  on public.cms_page_versions for select
  to anon, authenticated
  using (is_published_snapshot = true);

-- 6. Seed default system pages for Parth Classes tenant
-- tenant_id = 2998b0f3-ce2a-4237-bda0-d227fb24cc58
insert into public.cms_pages
  (tenant_id, slug, title, status, is_system_page, sort_order)
values
  ('2998b0f3-ce2a-4237-bda0-d227fb24cc58', '/',        'Home',    'published', true, 1),
  ('2998b0f3-ce2a-4237-bda0-d227fb24cc58', '/about',   'About Us','draft',     true, 2),
  ('2998b0f3-ce2a-4237-bda0-d227fb24cc58', '/faq',     'FAQ',     'draft',     true, 3),
  ('2998b0f3-ce2a-4237-bda0-d227fb24cc58', '/contact', 'Contact', 'draft',     true, 4)
on conflict (tenant_id, slug) do nothing;
