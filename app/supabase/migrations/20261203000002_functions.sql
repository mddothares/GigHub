-- Transactional rules that must run inside the database (TRD 3.3, D-009).
-- All functions are SECURITY DEFINER and only executable by service_role (the API).

-- Register: create profile rows in one transaction after the auth user exists.
create or replace function public.register_profile(
  p_user uuid, p_role public.user_role, p_email text, p_display_name text, p_phone text,
  p_student jsonb default null, p_business jsonb default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, email, display_name, phone)
  values (p_user, p_role, lower(p_email), p_display_name, p_phone);

  if p_role = 'student' then
    insert into student_profiles (user_id, full_name, department, skills)
    values (p_user, p_student->>'full_name', p_student->>'department',
            coalesce(array(select jsonb_array_elements_text(p_student->'skills')), '{}'));
  elsif p_role in ('business', 'company') then
    insert into business_profiles (user_id, kind, name, area, address, legal_name, registration_no, website, social_url, maps_url)
    values (p_user, case when p_role = 'company' then 'company' else 'individual' end,
            p_business->>'name', p_business->>'area', p_business->>'address', p_business->>'legal_name',
            p_business->>'registration_no', p_business->>'website', p_business->>'social_url', p_business->>'maps_url');
  end if;
end $$;

-- Select an applicant for the next free seat. Locks the job row so two parallel
-- selects for the last seat cannot both succeed.
create or replace function public.select_applicant(p_application uuid, p_actor uuid)
returns public.selections
language plpgsql security definer set search_path = public as $$
declare
  v_app applications;
  v_job jobs;
  v_sel selections;
  v_seat int;
begin
  select * into v_app from applications where id = p_application;
  if not found then raise exception 'NOT_FOUND: application' using errcode = 'P0002'; end if;

  select * into v_job from jobs where id = v_app.job_id for update;
  if v_job.business_id <> p_actor then raise exception 'FORBIDDEN: not your job' using errcode = '42501'; end if;
  if v_app.status <> 'applied' then raise exception 'RULE: application is not open for selection' using errcode = 'P0001'; end if;
  if v_job.status = 'closed' then raise exception 'RULE: job is closed' using errcode = 'P0001'; end if;
  if v_job.seats_filled >= v_job.vacancies then raise exception 'CONFLICT: all seats are filled' using errcode = 'P0001'; end if;

  select coalesce(max(seat_number), 0) + 1 into v_seat from selections where job_id = v_job.id;

  insert into selections (job_id, application_id, student_id, seat_number)
  values (v_job.id, v_app.id, v_app.student_id, v_seat)
  returning * into v_sel;

  update applications set status = 'selected' where id = v_app.id;
  update jobs set seats_filled = seats_filled + 1,
                  status = case when seats_filled + 1 >= vacancies then 'filled'::job_status else status end
  where id = v_job.id;

  insert into audit_log (actor_id, action, entity, entity_id, data)
  values (p_actor, 'application.select', 'application', v_app.id, jsonb_build_object('job_id', v_job.id, 'seat', v_seat));

  return v_sel;
end $$;

-- Change vacancies; never below seats already filled (UC-13). Reopens a filled job if seats free up.
create or replace function public.set_vacancies(p_job uuid, p_actor uuid, p_vacancies int)
returns public.jobs
language plpgsql security definer set search_path = public as $$
declare v_job jobs;
begin
  select * into v_job from jobs where id = p_job for update;
  if not found then raise exception 'NOT_FOUND: job' using errcode = 'P0002'; end if;
  if v_job.business_id <> p_actor then raise exception 'FORBIDDEN: not your job' using errcode = '42501'; end if;
  if p_vacancies < v_job.seats_filled then
    raise exception 'RULE: vacancies cannot be lower than the % seats already filled', v_job.seats_filled using errcode = 'P0001';
  end if;
  update jobs set vacancies = p_vacancies,
    status = case
      when status = 'closed' then status
      when seats_filled >= p_vacancies then 'filled'::job_status
      else 'open'::job_status end
  where id = p_job returning * into v_job;
  return v_job;
end $$;

-- Close jobs whose deadline passed (daily cron, D-018). Returns the closed jobs.
create or replace function public.close_expired_jobs(p_today date)
returns setof public.jobs
language plpgsql security definer set search_path = public as $$
begin
  return query
  update jobs set status = 'closed', closed_reason = 'deadline', closed_at = now()
  where status in ('open', 'filled') and deadline < p_today
  returning *;
end $$;

-- Rate limit: fixed window counter. Returns true when the call is allowed.
create or replace function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  insert into rate_limits as r (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end $$;

-- Lock functions down to the API (service_role) only.
revoke all on function public.register_profile(uuid, public.user_role, text, text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.select_applicant(uuid, uuid) from public, anon, authenticated;
revoke all on function public.set_vacancies(uuid, uuid, int) from public, anon, authenticated;
revoke all on function public.close_expired_jobs(date) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.register_profile(uuid, public.user_role, text, text, text, jsonb, jsonb) to service_role;
grant execute on function public.select_applicant(uuid, uuid) to service_role;
grant execute on function public.set_vacancies(uuid, uuid, int) to service_role;
grant execute on function public.close_expired_jobs(date) to service_role;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
