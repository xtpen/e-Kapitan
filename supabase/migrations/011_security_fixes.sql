-- =====================================================================
-- 011 SECURITY AND PRIVACY FIXES (Data Privacy Act, RA 10173)
-- Run once in the Supabase SQL Editor, after 002–010. Safe to run again.
-- Deploy the app version from the same commit at the same time: the app reads staff notes from
-- the new incident_report_notes table and tracks requests with track_request().
--
--   A. Private staff notes on reports move to a staff-only table
--   B. ID photos and files: staff open only the folders their job needs
--   C. Staff accounts link to a sign-up only when its email is confirmed, and only when created
--   D. Who sees whom: account details only for staff who handle residents or users
--   E. Staff who verify accounts can't change other account details, or their own
--   F. Only a super administrator can make super administrators or give "users" access
--   G. On-leave and deactivated staff lose access; turned-down accounts lose their resident link
--   H. Requests carry the resident's real name; residents can't mark their own papers verified
--   I. Fix-and-resend keeps the new pick-up day, mobile number and the resident's note
--   J. Guest reports: length limits, own photos only, and a limit on how many per hour
--   K. Guests track any request by its number (no names); the QR check only confirms issued papers
--   L. The very first staff member can be added; indexes for the security rules
-- =====================================================================


-- ---------------------------------------------------------------------
-- A. Private staff notes. Security rules work per row, not per column, so a resident who
-- filed a report could read internal_notes on it. The notes now live in their own table
-- that only staff with "complaints" access can read or write.
-- ---------------------------------------------------------------------
create table if not exists public.incident_report_notes (
  report_id  uuid primary key references public.incident_reports(id) on delete cascade,
  note       text not null default '' check (char_length(note) <= 4000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null default auth.uid()
);
alter table public.incident_report_notes enable row level security;
drop policy if exists "report notes: complaints staff" on public.incident_report_notes;
create policy "report notes: complaints staff" on public.incident_report_notes for all to authenticated
  using ((select public.has_access('complaints'))) with check ((select public.has_access('complaints')));

-- The report guard no longer touches the old column (it is removed below).
create or replace function public.incident_reports_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('complaints') then
    new.status := 'received';
    new.status_history := jsonb_build_array(jsonb_build_object(
      'status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.'));
    new.assigned_to := null; new.assigned_role := null;
    new.resolution_summary := null;
    new.reporter_profile_id := auth.uid();
  end if;
  return new;
end $$;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'incident_reports' and column_name = 'internal_notes') then
    insert into public.incident_report_notes (report_id, note)
    select id, internal_notes from public.incident_reports
    where coalesce(internal_notes, '') <> ''
    on conflict (report_id) do nothing;
    alter table public.incident_reports drop column internal_notes;
  end if;
end $$;


-- ---------------------------------------------------------------------
-- G (first, the rules below use these). Staff on leave or deactivated lose access, even a
-- super administrator. A turned-down or not-yet-verified account has no resident link, so
-- it can't read or file anything in a resident's name.
-- ---------------------------------------------------------------------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select pr.role in ('admin','superadmin') from profiles pr where pr.id = auth.uid()), false)
     and not exists (select 1 from personnel p where p.profile_id = auth.uid() and p.status <> 'active')
$$;

create or replace function public.has_access(area text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from profiles pr where pr.id = auth.uid() and pr.role = 'superadmin'
             and not exists (select 1 from personnel p where p.profile_id = pr.id and p.status <> 'active'))
      or exists (
           select 1 from personnel p join profiles pr on pr.id = p.profile_id
           where p.profile_id = auth.uid() and pr.role in ('admin','superadmin')
             and p.status = 'active' and area = any(p.access))
$$;

create or replace function public.my_resident_id() returns uuid
language sql stable security definer set search_path = public as $$
  select resident_id from profiles
  where id = auth.uid() and (verification_status = 'verified' or role in ('admin','superadmin'))
$$;


-- ---------------------------------------------------------------------
-- B. Files. A clerk who handles court bookings has no reason to open residents' IDs.
--   <account>/valid-id.*        the sign-up ID         staff with "residents"
--   <account>/requests/...      document requirements  staff with "documents"
--   <account>/prints/...        files to print         staff with "printing"
--   <account>/reports/...       report photos          staff with "complaints"
--   guest/...                   guests' report photos  staff with "complaints"
-- ---------------------------------------------------------------------
drop policy if exists "uploads: read own or staff" on storage.objects;
drop policy if exists "uploads: read own or staff with access" on storage.objects;
create policy "uploads: read own or staff with access" on storage.objects for select to authenticated
  using (
    bucket_id = 'uploads' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'guest' and (select public.has_access('complaints')))
      or ((storage.foldername(name))[2] = 'requests' and (select public.has_access('documents')))
      or ((storage.foldername(name))[2] = 'prints' and (select public.has_access('printing')))
      or ((storage.foldername(name))[2] = 'reports' and (select public.has_access('complaints')))
      or (coalesce(array_length(storage.foldername(name), 1), 0) = 1
          and (storage.foldername(name))[1] <> 'guest'
          and (select public.has_access('residents')))
    ));


-- ---------------------------------------------------------------------
-- C. Linking a staff row to an account by email. Before, anyone who signed up first with
-- a future staff member's email became that staff member. Now it only links on creation,
-- only to an account whose email is confirmed, and invites stay the main way to join.
-- Keep "Confirm email" ON in Authentication → Sign In / Providers → Email.
-- ---------------------------------------------------------------------
create or replace function public.personnel_link_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  if tg_op = 'INSERT' and new.profile_id is null and new.email <> '' then
    select p.id into new.profile_id
    from profiles p join auth.users u on u.id = p.id
    where lower(p.email) = new.email
      and u.email_confirmed_at is not null
      and not exists (select 1 from personnel x where x.profile_id = p.id and x.id <> new.id)
    limit 1;
  end if;
  return new;
end $$;


-- ---------------------------------------------------------------------
-- D. Account details (mobile, address) only for staff who handle residents or user accounts.
-- ---------------------------------------------------------------------
drop policy if exists "profiles: read own or staff" on public.profiles;
create policy "profiles: read own or staff" on public.profiles for select to authenticated
  using (id = auth.uid() or (select public.has_access('residents')) or (select public.has_access('users')));


-- ---------------------------------------------------------------------
-- E + F. Account changes.
--   Staff who verify accounts may only set verification, the rejection reason and the
--   resident link, and never on their own account.
--   Only a super administrator can make someone a super administrator.
-- ---------------------------------------------------------------------
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
declare allowed text[] := array['verification_status','rejection_reason','resident_id','verified_at'];
begin
  if public.from_app() then
    if not public.has_access('users') then
      if new.id = auth.uid() then
        raise exception 'You can''t change your own account here.';
      end if;
      if (to_jsonb(new) - allowed) <> (to_jsonb(old) - allowed) then
        raise exception 'Only a super administrator can change these account details.';
      end if;
    elsif coalesce(public.my_role(), '') <> 'superadmin'
          and new.role = 'superadmin' and old.role is distinct from 'superadmin' then
      raise exception 'Only a super administrator can make someone a super administrator.';
    end if;
  end if;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    new.verified_at := now();
    new.rejection_reason := null;
  end if;
  return new;
end $$;

create or replace function public.personnel_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.from_app() and coalesce(public.my_role(), '') <> 'superadmin' then
    if (new.role = 'super_admin' and (tg_op = 'INSERT' or old.role is distinct from 'super_admin'))
       or ('users' = any(new.access) and (tg_op = 'INSERT' or not ('users' = any(old.access)))) then
      raise exception 'Only a super administrator can give super administrator or user-management access.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists personnel_guard on public.personnel;
create trigger personnel_guard before insert or update on public.personnel
  for each row execute function public.personnel_guard();


-- ---------------------------------------------------------------------
-- H. Requests always carry the name (and purok) on the resident record, so nobody can file
-- in someone else's name. A resident can never mark a requirement as verified.
-- ---------------------------------------------------------------------
create or replace function public.resident_full_name(rid uuid) returns text
language sql stable security definer set search_path = public as $$
  select concat_ws(' ', r.first_name, nullif(r.middle_name, ''), r.last_name, nullif(r.suffix, ''))
  from residents r where r.id = rid
$$;

-- Keeps "verified" from before for the same paper and file; anything new or changed starts unverified.
create or replace function public.keep_verified(old_reqs jsonb, new_reqs jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(r || jsonb_build_object('verified', coalesce((
           select (o ->> 'verified')::boolean from jsonb_array_elements(coalesce(old_reqs, '[]'::jsonb)) o
           where o ->> 'name' = r ->> 'name' and coalesce(o ->> 'filePath', '') = coalesce(r ->> 'filePath', '')
           limit 1), false))), '[]'::jsonb)
  from jsonb_array_elements(coalesce(new_reqs, '[]'::jsonb)) r
$$;

-- I. The resident's note when they fix and resend a returned request.
alter table public.document_requests add column if not exists resident_note text
  check (resident_note is null or char_length(resident_note) <= 1000);

create or replace function public.document_requests_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'submitted';
    new.fee := (select fee from public.services where id = new.document_type);
    new.document_title := (select title from public.services where id = new.document_type);
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    new.purok := coalesce((select purok from public.residents where id = new.resident_id), new.purok);
    if new.is_free_due_to_exemption
       and not coalesce((select is_free_for_eligible from public.services where id = new.document_type), false) then
      new.is_free_due_to_exemption := false; new.exemption_reason := null;
    end if;
    new.requirements_submitted := public.keep_verified('[]'::jsonb, new.requirements_submitted);
    new.assigned_staff_id := null; new.assigned_staff_name := null;
    new.staff_notes := null; new.rejection_reason := null; new.completed_at := null; new.resident_note := null;
    new.verification_code := replace(gen_random_uuid()::text, '-', '');
  else
    if new.status not in ('returned','submitted') then
      raise exception 'Only staff can change this request''s status.';
    end if;
    if new.appointment_date is not null and new.appointment_date < current_date then
      raise exception 'Pick today or a later day.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object(
      'purpose', new.purpose,
      'contact_number', new.contact_number,
      'appointment_date', new.appointment_date,
      'resident_note', new.resident_note,
      'requirements_submitted', public.keep_verified(old.requirements_submitted, new.requirements_submitted),
      'status', new.status,
      'updated_at', now()));
  end if;
  return new;
end $$;

create or replace function public.print_requests_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('printing') then
    new.status := 'pending'; new.rejection_reason := null; new.notes := null;
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
  end if;
  return new;
end $$;

create or replace function public.court_reservations_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('court') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.notes := null; new.submitted_at := now();
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    if exists (select 1 from public.court_closures where date = new.date) then
      raise exception 'The court is closed on that date.';
    end if;
  else
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel your booking.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object('status', 'cancelled'));
  end if;
  return new;
end $$;

create or replace function public.appointments_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'confirmed'; new.submitted_at := now();
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    if extract(isodow from new.date) > 5 then
      raise exception 'The hall is open Monday to Friday. Pick a weekday.';
    end if;
  else
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel your appointment.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object('status', 'cancelled'));
  end if;
  return new;
end $$;


-- ---------------------------------------------------------------------
-- J. Reports from the app: sensible lengths, attach only your own (or guest) photos, and at
-- most 5 reports per 15 minutes from one place (guests) or 10 per account.
-- ---------------------------------------------------------------------
alter table public.incident_reports add column if not exists submitted_from text;
create index if not exists incident_reports_submitted_from_idx on public.incident_reports (submitted_from, submitted_at);

create or replace function public.file_report(report jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  ref text;
  ip text := nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), '');
  paths text[] := coalesce(array(select jsonb_array_elements_text(report -> 'attachment_paths')), '{}');
  p text;
begin
  if char_length(coalesce(report ->> 'title', '')) > 200
     or char_length(coalesce(report ->> 'description', '')) not between 15 and 4000
     or char_length(coalesce(report ->> 'location', '')) not between 1 and 300
     or char_length(coalesce(report ->> 'reporter_name', '')) > 120
     or char_length(coalesce(report ->> 'reporter_contact', '')) > 40 then
    raise exception 'Some details are too long or missing. Check the report and try again.';
  end if;
  if array_length(paths, 1) > 5 then
    raise exception 'Attach up to 5 photos.';
  end if;
  foreach p in array paths loop
    if not (p like 'guest/%' or (auth.uid() is not null and p like auth.uid()::text || '/reports/%')) then
      raise exception 'Attach only photos you added to this report.';
    end if;
  end loop;
  if auth.uid() is null then
    if ip is not null and (select count(*) from incident_reports
                           where submitted_from = ip and submitted_at > now() - interval '15 minutes') >= 5 then
      raise exception 'Too many reports from here. Please wait a few minutes and try again.';
    end if;
  elsif (select count(*) from incident_reports
         where reporter_profile_id = auth.uid() and submitted_at > now() - interval '15 minutes') >= 10 then
    raise exception 'Too many reports. Please wait a few minutes and try again.';
  end if;

  insert into incident_reports (category, title, description, location, purok, incident_date_time,
    reporter_name, reporter_contact, is_anonymous, attachment_paths, reporter_profile_id, status, status_history, submitted_from)
  values (
    report ->> 'category', report ->> 'title', report ->> 'description', report ->> 'location', report ->> 'purok',
    (report ->> 'incident_date_time')::timestamptz,
    coalesce(report ->> 'reporter_name', ''), coalesce(report ->> 'reporter_contact', ''),
    coalesce((report ->> 'is_anonymous')::boolean, false),
    paths, auth.uid(), 'received',
    jsonb_build_array(jsonb_build_object('status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.')),
    ip)
  returning reference_number into ref;
  return ref;
end $$;
grant execute on function public.file_report(jsonb) to anon, authenticated;


-- ---------------------------------------------------------------------
-- K. Guest tracking for every kind of request: what it is and where it stands. No names,
-- contacts, notes or files. And the QR check only confirms papers the barangay issued.
-- ---------------------------------------------------------------------
create or replace function public.track_request(ref text)
returns table (reference_number text, kind text, what text, status text, submitted_at timestamptz, last_update timestamptz)
language sql stable security definer set search_path = public as $$
  with r as (select upper(trim(ref)) as v)
  select d.reference_number, 'document', d.document_title, d.status, d.submitted_at, d.updated_at
    from document_requests d, r where d.reference_number = r.v
  union all
  select p.reference_number, 'printing', 'Printing', p.status, p.submitted_at, p.submitted_at
    from print_requests p, r where p.reference_number = r.v
  union all
  select c.reference_number, 'court', 'Court booking, ' || to_char(c.date, 'Mon DD'), c.status, c.submitted_at, c.submitted_at
    from court_reservations c, r where c.reference_number = r.v
  union all
  select a.reference_number, 'appointment', a.service_title, a.status, a.submitted_at, a.submitted_at
    from appointments a, r where a.reference_number = r.v
$$;
grant execute on function public.track_request(text) to anon, authenticated;

create or replace function public.verify_document(code text)
returns table (reference_number text, document_title text, resident_name text, status text, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.reference_number, d.document_title, d.resident_name, d.status, d.completed_at
  from document_requests d
  where d.verification_code = trim(code) and d.status in ('approved', 'ready_for_release', 'completed')
$$;


-- ---------------------------------------------------------------------
-- L. The first staff member. The "keep one super administrator" rule only applies once the
-- barangay has had one, so a new project can add its first staff rows.
-- ---------------------------------------------------------------------
create or replace function public.personnel_sync_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from personnel where role = 'super_admin')
     and not exists (select 1 from personnel where role = 'super_admin' and status = 'active' and profile_id is not null) then
    raise exception 'Keep at least one active super administrator.';
  end if;

  if tg_op <> 'INSERT' and old.profile_id is not null
     and (tg_op = 'DELETE' or new.profile_id is distinct from old.profile_id) then
    update profiles set role = 'citizen', role_title = 'Resident' where id = old.profile_id;
  end if;

  if tg_op <> 'DELETE' and new.profile_id is not null then
    update profiles set
      role = case when new.status = 'deactivated' then 'citizen'
                  when new.role = 'super_admin' then 'superadmin'
                  else 'admin' end,
      role_title = case when new.status = 'deactivated' then 'Resident' else new.position end,
      verification_status = 'verified'
    where id = new.profile_id;
  end if;
  return null;
end $$;

-- Indexes the security rules and "my requests" lists look up by.
create index if not exists print_requests_resident_idx on public.print_requests (resident_id);
create index if not exists court_reservations_resident_idx on public.court_reservations (resident_id);
create index if not exists incident_reports_reporter_idx on public.incident_reports (reporter_profile_id);
create index if not exists personnel_profile_status_idx on public.personnel (profile_id, status);

-- Live updates for staff notes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'incident_report_notes') then
    alter publication supabase_realtime add table public.incident_report_notes;
  end if;
end $$;

-- Undo a half-finished "make a resident record and link the account": staff with "residents"
-- access may remove a record made in the last hour that no account is linked to yet.
drop policy if exists "residents: staff remove unlinked new" on public.residents;
create policy "residents: staff remove unlinked new" on public.residents for delete to authenticated
  using ((select public.has_access('residents'))
         and created_at > now() - interval '1 hour'
         and not exists (select 1 from public.profiles p where p.resident_id = residents.id));
