create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text not null default '',
  body text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  source_url text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  published_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  placement text not null,
  image_url text,
  target_url text,
  active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.sports (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  enabled boolean not null default true
);

create table if not exists public.featured_matches (
  id uuid primary key default gen_random_uuid(),
  provider_match_id text not null unique,
  featured_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.favourite_teams (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_team_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, provider_team_id)
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.website_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and role in ('admin', 'editor')
  );
$$;

alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.articles enable row level security;
alter table public.advertisements enable row level security;
alter table public.sports enable row level security;
alter table public.featured_matches enable row level security;
alter table public.favourite_teams enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.website_settings enable row level security;

create policy "Admins can read admin roles" on public.admin_users for select to authenticated using (public.is_admin());
create policy "Public can read published articles" on public.articles for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy "Admins manage articles" on public.articles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read active advertisements" on public.advertisements for select to anon, authenticated using (active = true and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "Admins manage advertisements" on public.advertisements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read enabled sports" on public.sports for select to anon, authenticated using (enabled = true);
create policy "Admins manage sports" on public.sports for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public can read featured matches" on public.featured_matches for select to anon, authenticated using (featured_until is null or featured_until > now());
create policy "Admins manage featured matches" on public.featured_matches for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Users manage own favourite teams" on public.favourite_teams for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Admins read newsletter subscribers" on public.newsletter_subscribers for select to authenticated using (public.is_admin());
create policy "Public can subscribe to newsletter" on public.newsletter_subscribers for insert to anon, authenticated with check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' and confirmed_at is null);
create policy "Public can read public settings" on public.website_settings for select to anon, authenticated using (key not like 'private_%');
create policy "Admins manage website settings" on public.website_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.articles, public.categories, public.advertisements, public.sports, public.featured_matches, public.website_settings to anon, authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on public.articles, public.categories, public.advertisements, public.sports, public.featured_matches, public.website_settings to authenticated;
grant select, insert, delete on public.favourite_teams to authenticated;
grant select on public.newsletter_subscribers to authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
