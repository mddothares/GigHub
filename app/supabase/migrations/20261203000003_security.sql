-- Row Level Security: on for every table, with NO policies for anon/authenticated (D-004).
-- The browser never talks to Supabase; only the API (service_role, which bypasses RLS) does.

alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.business_profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.selections enable row level security;
alter table public.completions enable row level security;
alter table public.payment_records enable row level security;
alter table public.reports enable row level security;
alter table public.report_notes enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;

-- Defence in depth: remove table privileges from the public API roles entirely.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

-- Private bucket for completion photos (JPEG/PNG, max 2 MB). Accessed only through signed URLs from the API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('completion-images', 'completion-images', false, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png'];
