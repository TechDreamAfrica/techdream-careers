-- =============================================================
-- Tech Dream Africa — Careers Platform
-- Supabase schema, security policies, and storage configuration
-- Run this once in the Supabase SQL editor for a fresh project.
-- =============================================================

-- ---------- Extensions ----------
create extension if not exists "pgcrypto";

-- ---------- Departments ----------
create table if not exists public.departments (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  created_at  timestamptz not null default now()
);

insert into public.departments (name, slug) values
  ('Engineering', 'engineering'),
  ('AI & Machine Learning', 'ai-ml'),
  ('Product & Design', 'product-design'),
  ('Sales & Business Development', 'sales-bd'),
  ('Marketing', 'marketing'),
  ('Operations', 'operations'),
  ('Customer Success', 'customer-success'),
  ('Internships', 'internships')
on conflict (slug) do nothing;

-- ---------- Positions ----------
create table if not exists public.positions (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  slug                text not null unique,
  department_id       uuid references public.departments(id) on delete set null,
  location             text not null default 'Accra, Ghana',
  work_mode           text not null default 'On-site' check (work_mode in ('On-site','Hybrid','Remote')),
  employment_type     text not null default 'Full-time' check (employment_type in ('Full-time','Part-time','Contract','Internship')),
  seniority           text not null default 'Mid-level' check (seniority in ('Internship','Entry-level','Mid-level','Senior','Lead','Executive')),
  summary             text not null,               -- short teaser shown on listing cards
  description         text not null,               -- full role description (markdown/plain text)
  responsibilities    text[] not null default '{}',
  requirements        text[] not null default '{}',
  nice_to_have        text[] not null default '{}',
  benefits            text[] not null default '{}',
  salary_min          numeric,
  salary_max          numeric,
  salary_currency     text default 'GHS',
  salary_is_public    boolean not null default false,
  application_deadline date,
  status              text not null default 'draft' check (status in ('draft','open','closed')),
  featured            boolean not null default false,
  posted_at           timestamptz default now(),
  created_by          uuid references auth.users(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_positions_status on public.positions (status);
create index if not exists idx_positions_department on public.positions (department_id);
create index if not exists idx_positions_slug on public.positions (slug);

-- keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_positions_updated_at on public.positions;
create trigger trg_positions_updated_at
  before update on public.positions
  for each row execute function public.set_updated_at();

-- ---------- Applications ----------
create table if not exists public.applications (
  id                uuid primary key default gen_random_uuid(),
  position_id       uuid not null references public.positions(id) on delete cascade,
  full_name         text not null,
  email             text not null,
  phone             text,
  location          text,
  linkedin_url      text,
  portfolio_url     text,
  cover_letter      text,
  resume_path       text not null,     -- path inside the 'resumes' storage bucket
  resume_filename   text,
  status            text not null default 'new'
                      check (status in ('new','reviewing','shortlisted','interview','offer','hired','rejected')),
  internal_notes    text,
  source            text default 'careers.techdreamafrica.org',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_applications_position on public.applications (position_id);
create index if not exists idx_applications_status on public.applications (status);
create index if not exists idx_applications_email on public.applications (email);

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- ---------- Admin users ----------
-- Whitelist of auth.users allowed into the admin dashboard.
-- Add an admin by inserting their auth.users.id here after they sign up
-- (Supabase Auth -> Users), or via the bootstrap query at the bottom.
create table if not exists public.admin_users (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  role        text not null default 'admin' check (role in ('owner','admin','recruiter')),
  created_at  timestamptz not null default now()
);

-- Helper used inside RLS policies
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.admin_users where id = auth.uid()
  );
$$ language sql stable security definer set search_path = public;

-- ---------- Row Level Security ----------
alter table public.departments enable row level security;
alter table public.positions enable row level security;
alter table public.applications enable row level security;
alter table public.admin_users enable row level security;

-- Departments: anyone can read, only admins can write
drop policy if exists "departments_public_read" on public.departments;
create policy "departments_public_read" on public.departments
  for select using (true);

drop policy if exists "departments_admin_write" on public.departments;
create policy "departments_admin_write" on public.departments
  for all using (public.is_admin()) with check (public.is_admin());

-- Positions: public can read only OPEN roles, admins can read/write everything
drop policy if exists "positions_public_read_open" on public.positions;
create policy "positions_public_read_open" on public.positions
  for select using (status = 'open' or public.is_admin());

drop policy if exists "positions_admin_write" on public.positions;
create policy "positions_admin_write" on public.positions
  for insert with check (public.is_admin());

drop policy if exists "positions_admin_update" on public.positions;
create policy "positions_admin_update" on public.positions
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "positions_admin_delete" on public.positions;
create policy "positions_admin_delete" on public.positions
  for delete using (public.is_admin());

-- Applications: anyone (anon) can INSERT (apply), only admins can read/update/delete
drop policy if exists "applications_public_insert" on public.applications;
create policy "applications_public_insert" on public.applications
  for insert with check (true);

drop policy if exists "applications_admin_read" on public.applications;
create policy "applications_admin_read" on public.applications
  for select using (public.is_admin());

drop policy if exists "applications_admin_update" on public.applications;
create policy "applications_admin_update" on public.applications
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "applications_admin_delete" on public.applications;
create policy "applications_admin_delete" on public.applications
  for delete using (public.is_admin());

-- admin_users: only admins can see the admin list; nobody can self-insert via the client
drop policy if exists "admin_users_admin_read" on public.admin_users;
create policy "admin_users_admin_read" on public.admin_users
  for select using (public.is_admin());

-- (No insert/update/delete policy for admin_users → only editable via the
--  Supabase SQL editor or service_role key. This is intentional: prevents
--  a compromised anon/admin session from granting itself more access.)

-- ---------- Storage: resumes bucket ----------
insert into storage.buckets (id, name, public)
  values ('resumes', 'resumes', false)
  on conflict (id) do nothing;

-- Applicants can upload (INSERT) their own resume, but cannot list/read/overwrite others'
drop policy if exists "resumes_public_upload" on storage.objects;
create policy "resumes_public_upload" on storage.objects
  for insert with check (bucket_id = 'resumes');

-- Only admins can read/download resumes
drop policy if exists "resumes_admin_read" on storage.objects;
create policy "resumes_admin_read" on storage.objects
  for select using (bucket_id = 'resumes' and public.is_admin());

drop policy if exists "resumes_admin_delete" on storage.objects;
create policy "resumes_admin_delete" on storage.objects
  for delete using (bucket_id = 'resumes' and public.is_admin());

-- =============================================================
-- BOOTSTRAP: run this AFTER you have created your first admin
-- login in Supabase Auth (Authentication -> Users -> Add user).
-- Replace the email below, then run just this statement.
-- =============================================================
-- insert into public.admin_users (id, full_name, role)
-- select id, 'Godfred Asibu Franklyn', 'owner'
-- from auth.users where email = 'you@techdreamafrica.org'
-- on conflict (id) do nothing;

-- =============================================================
-- SAMPLE DATA (optional) — remove or edit before going live
-- =============================================================
-- insert into public.positions
--   (title, slug, department_id, location, work_mode, employment_type, seniority,
--    summary, description, responsibilities, requirements, nice_to_have, benefits,
--    status, featured)
-- select
--   'Frontend Engineer (React)', 'frontend-engineer-react',
--   (select id from public.departments where slug = 'engineering'),
--   'Accra, Ghana', 'Hybrid', 'Full-time', 'Mid-level',
--   'Build client-facing products used by businesses across Ghana and West Africa.',
--   'We are looking for a Frontend Engineer to join our product team...',
--   array['Build and maintain React/Next.js applications','Collaborate with design on UI/UX','Write tests and participate in code review'],
--   array['2+ years with React','Strong CSS/Tailwind skills','Experience with REST/GraphQL APIs'],
--   array['Experience with TypeScript','Familiarity with Supabase or Firebase'],
--   array['Competitive salary','Remote-friendly, async-first culture','Learning & development budget'],
--   'open', true;
