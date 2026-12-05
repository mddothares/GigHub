-- Gig Hub demo accounts, for the Supabase SQL Editor (Dashboard > SQL Editor > New query > Run).
-- Creates the same 12 logins as scripts/seed.js, already email-confirmed, with their profiles.
-- Safe to run twice: an email that already exists is skipped.
-- Demo passwords are public (README.md). Do not run this on a project with real users.

create or replace function pg_temp.demo_user(
  p_email text, p_password text, p_role public.user_role, p_name text,
  p_phone text default null, p_student jsonb default null, p_business jsonb default null,
  p_verified boolean default false
) returns void language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where email = lower(p_email)) then
    raise notice 'skipped %, already exists', p_email;
    return;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', lower(p_email),
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
          jsonb_build_object('sub', v_id::text, 'email', lower(p_email), 'email_verified', true),
          now(), now(), now());

  perform public.register_profile(v_id, p_role, p_email, p_name, p_phone, p_student, p_business);

  if p_verified then
    update public.business_profiles set verification = 'verified', verified_at = now() where user_id = v_id;
  end if;
end $$;

select pg_temp.demo_user('admin@gighub.local', 'Admin@12345', 'admin', 'Gig Hub Admin');
select pg_temp.demo_user('university@gighub.local', 'Univ@12345', 'university', 'IUB Student Affairs (pilot)');

select pg_temp.demo_user('tasnim@iub.edu.bd', 'Student@123', 'student', 'Tasnim Rahman', '01711 204 558',
  '{"full_name":"Tasnim Rahman","department":"BBA","skills":["Customer service","Canva","English writing"]}');
select pg_temp.demo_user('farhan@iub.edu.bd', 'Student@123', 'student', 'Farhan Kabir', '01712 448 903',
  '{"full_name":"Farhan Kabir","department":"BBA (Marketing)","skills":["Customer service","Cash handling"]}');
select pg_temp.demo_user('arif@iub.edu.bd', 'Student@123', 'student', 'Arif Hossain', '01923 774 015',
  '{"full_name":"Arif Hossain","department":"CSE","skills":["Manual testing","Excel","Bangla and English"]}');
select pg_temp.demo_user('nusrat@iub.edu.bd', 'Student@123', 'student', 'Nusrat Jahan', '01815 330 221',
  '{"full_name":"Nusrat Jahan","department":"Economics","skills":["Maths","Tutoring"]}');

select pg_temp.demo_user('cafe@gighub.local', 'Business@123', 'business', 'Kacha Morich Cafe', '01730 118 442', null,
  '{"name":"Kacha Morich Cafe","area":"Bashundhara","address":"House 14, Road 7, Block C, Bashundhara R/A","social_url":"https://facebook.com/kachamorichcafe","maps_url":"https://maps.app.goo.gl/example1"}', true);
select pg_temp.demo_user('tutoring@gighub.local', 'Business@123', 'business', 'Notun Path Tutoring', '01755 902 117', null,
  '{"name":"Notun Path Tutoring","area":"Banani","address":"Road 11, Banani","website":"https://notunpath.example.com"}', true);
select pg_temp.demo_user('fitness@gighub.local', 'Business@123', 'business', 'Uttara Fitness Club', '01799 610 334', null,
  '{"name":"Uttara Fitness Club","area":"Uttara","address":"Sector 7, Road 14, Uttara","social_url":"https://facebook.com/uttarafitnessclub"}', false);

select pg_temp.demo_user('studio@gighub.local', 'Company@123', 'company', 'Pixelbari Studio', '01844 220 901', null,
  '{"name":"Pixelbari Studio","area":"Dhanmondi","address":"Road 27, Dhanmondi","legal_name":"Pixelbari Studio Limited","registration_no":"C-174221/2021","website":"https://pixelbari.example.com"}', true);
select pg_temp.demo_user('events@gighub.local', 'Company@123', 'company', 'Shapla Events Ltd', '01819 220 471', null,
  '{"name":"Shapla Events Ltd","area":"Bashundhara","legal_name":"Shapla Events Limited","registration_no":"C-160934/2019","website":"https://shaplaevents.example.com"}', true);
select pg_temp.demo_user('hr@gighub.local', 'Company@123', 'company', 'Nodi Software Ltd', '01911 450 776', null,
  '{"name":"Nodi Software Ltd","area":"Gulshan","address":"Level 6, 52 Gulshan Avenue, Gulshan 1","legal_name":"Nodi Software Limited","registration_no":"C-188410/2022","website":"https://nodisoftware.example.com"}', true);
select pg_temp.demo_user('bayside@gighub.local', 'Company@123', 'company', 'Bayside Logistics Ltd', '01677 300 812', null,
  '{"name":"Bayside Logistics Ltd","legal_name":"Bayside Logistics Limited","registration_no":"C-182347/2019","website":"https://bayside.example.com"}', false);

select p.role, p.email, p.display_name from public.profiles p order by p.role, p.email;
