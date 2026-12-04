-- Gig Hub schema. See docs/trd.md section 3.

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.user_role as enum ('student', 'business', 'company', 'admin', 'university');
create type public.account_status as enum ('active', 'suspended');
create type public.verification_status as enum ('pending', 'verified', 'rejected', 'revoked');
create type public.employment_type as enum ('part_time', 'full_time', 'temporary', 'internship', 'freelance', 'contract', 'one_time_gig', 'seasonal');
create type public.pay_structure as enum ('hourly', 'daily', 'weekly', 'monthly', 'fixed');
create type public.pay_method as enum ('cash', 'bkash', 'nagad', 'bank_transfer', 'other');
create type public.location_type as enum ('business_premises', 'other_place', 'online', 'private_home');
create type public.work_arrangement as enum ('on_site', 'remote', 'hybrid');
create type public.job_status as enum ('open', 'filled', 'closed');
create type public.application_status as enum ('applied', 'selected', 'not_selected', 'withdrawn');
create type public.completion_state as enum ('pending', 'confirmed', 'rejected');
create type public.payment_state as enum ('paid', 'not_paid');
create type public.report_category as enum ('unsafe_place', 'illegal_task', 'deceptive_listing', 'non_payment', 'harassment', 'other');
create type public.report_status as enum ('open', 'under_review', 'escalated', 'closed');

-- ---------- updated_at helper ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  email text not null unique,
  display_name text not null check (char_length(display_name) between 1 and 120),
  phone text,
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create table public.student_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  university text not null default 'Independent University, Bangladesh',
  department text,
  skills text[] not null default '{}',
  bio text check (bio is null or char_length(bio) <= 1000)
);

create table public.business_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('individual', 'company')),
  name text not null check (char_length(name) between 2 and 120),
  area text,
  address text,
  description text check (description is null or char_length(description) <= 2000),
  legal_name text,
  registration_no text,
  website text,
  social_url text,
  maps_url text,
  verification public.verification_status not null default 'pending',
  verification_note text,
  verified_at timestamptz,
  verified_by uuid references public.profiles (id),
  constraint company_fields check (kind <> 'company' or (legal_name is not null and registration_no is not null)),
  constraint individual_proof check (
    kind <> 'individual' or (
      address is not null and
      coalesce(website, social_url, maps_url, registration_no) is not null
    )
  )
);

-- ---------- Jobs ----------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_profiles (user_id) on delete cascade,
  business_name text not null,
  title text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 20 and 5000),
  employment_type public.employment_type not null,
  category text not null check (char_length(category) between 2 and 60),
  pay_amount numeric(10, 2) not null check (pay_amount > 0 and pay_amount <= 10000000),
  pay_structure public.pay_structure not null,
  pay_method public.pay_method not null,
  pay_method_note text,
  location_type public.location_type not null,
  location_text text not null check (char_length(location_text) between 3 and 200),
  area text,
  work_arrangement public.work_arrangement,
  safety_note text check (safety_note is null or char_length(safety_note) <= 1000),
  skills text[] not null default '{}',
  experience text,
  schedule text,
  start_date date,
  end_date date,
  deadline date not null,
  vacancies int not null check (vacancies between 1 and 100),
  seats_filled int not null default 0 check (seats_filled >= 0),
  status public.job_status not null default 'open',
  closed_reason text check (closed_reason is null or closed_reason in ('business', 'deadline', 'admin')),
  closed_at timestamptz,
  verification public.verification_status not null default 'pending',
  verification_note text,
  verified_at timestamptz,
  verified_by uuid references public.profiles (id),
  review_changes jsonb,
  is_private_home boolean generated always as (location_type = 'private_home') stored,
  search_tsv tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(business_name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, '') || ' ' || coalesce(area, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seats_within_vacancies check (seats_filled <= vacancies),
  constraint dates_order check (end_date is null or start_date is null or end_date >= start_date)
);
create trigger jobs_touch before update on public.jobs for each row execute function public.touch_updated_at();
create index jobs_public_idx on public.jobs (verification, status, deadline);
create index jobs_business_idx on public.jobs (business_id);
create index jobs_search_idx on public.jobs using gin (search_tsv);
create index jobs_type_idx on public.jobs (employment_type);
create index jobs_category_idx on public.jobs (category);

-- ---------- Applications and selections ----------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  student_id uuid not null references public.student_profiles (user_id) on delete cascade,
  message text check (message is null or char_length(message) <= 600),
  status public.application_status not null default 'applied',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, student_id)
);
create trigger applications_touch before update on public.applications for each row execute function public.touch_updated_at();
create index applications_student_idx on public.applications (student_id);

create table public.selections (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  application_id uuid not null unique references public.applications (id) on delete cascade,
  student_id uuid not null references public.student_profiles (user_id) on delete cascade,
  seat_number int not null check (seat_number >= 1),
  created_at timestamptz not null default now(),
  unique (job_id, seat_number)
);
create index selections_student_idx on public.selections (student_id);

-- ---------- Completion and payment (append-only) ----------
create table public.completions (
  id uuid primary key default gen_random_uuid(),
  selection_id uuid not null references public.selections (id) on delete cascade,
  note text check (note is null or char_length(note) <= 2000),
  image_path text,
  state public.completion_state not null default 'pending',
  reject_reason text,
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint reject_needs_reason check (state <> 'rejected' or char_length(coalesce(reject_reason, '')) >= 5)
);
create index completions_selection_idx on public.completions (selection_id, submitted_at desc);

create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  selection_id uuid not null references public.selections (id) on delete cascade,
  state public.payment_state not null,
  actor_id uuid not null references public.profiles (id),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index payment_records_selection_idx on public.payment_records (selection_id, created_at desc);

-- ---------- Reports ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  category public.report_category not null,
  description text not null check (char_length(description) between 10 and 2000),
  status public.report_status not null default 'open',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger reports_touch before update on public.reports for each row execute function public.touch_updated_at();
create index reports_status_idx on public.reports (status, created_at desc);

create table public.report_notes (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  author_role public.user_role not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- ---------- Notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

-- ---------- Audit log ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  data jsonb,
  created_at timestamptz not null default now()
);
create index audit_entity_idx on public.audit_log (entity, entity_id);

-- ---------- Rate limiting ----------
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count int not null
);
