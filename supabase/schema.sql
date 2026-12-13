-- =====================================================================
-- e-Kapitan database schema for Supabase (Barangay Sto. Angel)
--
-- HOW TO RUN: Supabase dashboard → SQL Editor → New query → paste this
-- whole file → Run. Run it ONCE on a fresh project (running it twice
-- fails on "already exists"; that is safe, nothing is lost).
--
-- What it creates:
--   1. Tables that match frontend/src/types.ts (snake_case columns)
--   2. Row Level Security (RLS) on every table + the rules (policies)
--   3. A profile row for every new Supabase Auth user (role = citizen)
--   4. Public lookups for guests: track a report, verify a document,
--      see which court slots are taken (without seeing who booked them)
--   5. A private "uploads" storage bucket (each user has their own folder)
--   6. Starter data: the 6 document services and the 3 court slots
--
-- Roles: citizen (resident), admin (staff), superadmin.
-- What a staff member can open is decided by personnel.access, the same
-- areas as the admin side: documents, complaints, printing, court,
-- residents, management, reports, users. Superadmins can open everything.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- Residents of the barangay (the master list staff manage).
create table public.residents (
  id               uuid primary key default gen_random_uuid(),
  resident_number  text unique not null,               -- e.g. "SA-2024-0012"
  first_name       text not null,
  middle_name      text,
  last_name        text not null,
  suffix           text,
  birth_date       date not null,
  gender           text not null check (gender in ('Male','Female','Other')),
  civil_status     text not null check (civil_status in ('Single','Married','Widowed','Separated')),
  address          text not null,
  purok            text not null,
  household_id     uuid,
  is_household_head boolean not null default false,
  contact_number   text not null default '',
  email            text,
  occupation       text not null default '',
  is_senior        boolean not null default false,
  is_pwd           boolean not null default false,
  is_indigent      boolean not null default false,
  is_voter         boolean not null default false,
  registered_date  date not null default current_date,
  status           text not null default 'active' check (status in ('active','archived','deceased','transferred')),
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.residents (last_name, first_name);
create index on public.residents (purok);

create table public.households (
  id                     uuid primary key default gen_random_uuid(),
  household_number       text unique not null,
  head_resident_id       uuid references public.residents(id) on delete set null,
  purok                  text not null,
  address                text not null,
  monthly_income_bracket text not null default '',
  is_4ps_beneficiary     boolean not null default false,
  created_at             timestamptz not null default now()
);
alter table public.residents
  add constraint residents_household_fk foreign key (household_id) references public.households(id) on delete set null;

-- One row per login (Supabase Auth user). Created automatically on sign-up.
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text,
  role        text not null default 'citizen' check (role in ('citizen','admin','superadmin')),
  role_title  text not null default 'Resident',
  resident_id uuid unique references public.residents(id) on delete set null, -- linked by staff after verifying the person
  created_at  timestamptz not null default now()
);

-- Staff accounts and what each can open (Admin → Personnel).
create table public.personnel (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid unique references public.profiles(id) on delete set null,
  name        text not null,
  position    text not null,
  role        text not null check (role in ('super_admin','administrator','records','desk','peace_order','health','viewer')),
  access      text[] not null default '{}',
  email       text not null,
  mobile      text not null default '',
  status      text not null default 'active' check (status in ('active','on_leave','deactivated')),
  last_active timestamptz,
  added_on    date not null default current_date,
  constraint personnel_access_valid check (access <@ array['documents','complaints','printing','court','residents','management','reports','users']::text[])
);

create table public.officials (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  position        text not null,
  committee       text not null,
  contact_details text not null default '',
  status          text not null default 'Active (Incumbent)'
                  check (status in ('Active (Incumbent)','Inactive (Former)','Suspended','On Leave (Absent)')),
  avatar_url      text,
  created_at      timestamptz not null default now()
);

-- Documents residents can request (Admin → Services).
create table public.services (
  id                  text primary key,                 -- e.g. 'barangay_clearance'
  title               text not null,
  category            text not null check (category in ('Clearance','Certification','Permit','Social Service')),
  description         text not null,
  fee                 numeric(10,2) not null default 0 check (fee >= 0),
  is_free_for_eligible boolean not null default false,
  eligible_criteria   text not null default '',
  processing_time     text not null,
  requirements        text[] not null default '{}',
  validity_months     int not null default 6 check (validity_months between 1 and 60),
  available_online    boolean not null default true,
  updated_at          timestamptz not null default now()
);

create sequence public.document_request_seq;
create table public.document_requests (
  id                     uuid primary key default gen_random_uuid(),
  reference_number       text unique not null
                         default 'REQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.document_request_seq')::text, 4, '0'),
  document_type          text not null references public.services(id),
  document_title         text not null,
  resident_id            uuid not null references public.residents(id),
  resident_name          text not null,
  purok                  text not null,
  contact_number         text not null default '',
  purpose                text not null,
  status                 text not null default 'submitted'
                         check (status in ('submitted','under_review','approved','ready_for_release','completed','rejected','returned')),
  submitted_at           timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  completed_at           timestamptz,
  fee                    numeric(10,2) not null default 0,
  is_free_due_to_exemption boolean not null default false,
  exemption_reason       text,
  processing_method      text not null default 'pickup' check (processing_method in ('pickup','express_counter','digital_copy')),
  appointment_date       date,
  appointment_time       text,
  assigned_staff_id      uuid references public.personnel(id) on delete set null,
  assigned_staff_name    text,
  staff_notes            text,
  verification_code      text unique not null default replace(gen_random_uuid()::text, '-', ''), -- printed as the QR code
  rejection_reason       text,
  requirements_submitted jsonb not null default '[]'   -- [{ name, submitted, verified, file_path? }]
);
create index on public.document_requests (resident_id);
create index on public.document_requests (status, submitted_at);

create sequence public.incident_seq;
create table public.incident_reports (
  id                  uuid primary key default gen_random_uuid(),
  reference_number    text unique not null
                      default 'INC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.incident_seq')::text, 4, '0'),
  reporter_profile_id uuid references public.profiles(id) on delete set null default auth.uid(), -- null for guests
  category            text not null check (category in ('Noise Disturbance','Neighbor Dispute','Sanitation & Garbage',
                        'Public Safety / Streetlight','Stray Animal Concern','Drainage / Flooding','Other Community Concern')),
  title               text not null,
  description         text not null,
  location            text not null,
  purok               text not null,
  incident_date_time  timestamptz not null,
  reporter_name       text not null default '',
  reporter_contact    text not null default '',
  is_anonymous        boolean not null default false,
  status              text not null default 'received'
                      check (status in ('received','assigned','in_progress','hearing_scheduled','resolved','dismissed')),
  status_history      jsonb not null default '[]',    -- [{ status, updatedAt, updatedBy, note }]
  assigned_to         text,
  assigned_role       text,
  internal_notes      text,                            -- staff only, never shown to residents
  resolution_summary  text,
  attachment_paths    text[] not null default '{}',
  submitted_at        timestamptz not null default now()
);
create index on public.incident_reports (status, submitted_at);

create sequence public.print_seq;
create table public.print_requests (
  id               uuid primary key default gen_random_uuid(),
  reference_number text unique not null
                   default 'PRT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.print_seq')::text, 4, '0'),
  resident_id      uuid not null references public.residents(id),
  resident_name    text not null,
  file_name        text not null,
  file_path        text,                               -- path in the "uploads" bucket
  pages            int not null check (pages > 0),
  copies           int not null default 1 check (copies between 1 and 50),
  paper_size       text not null check (paper_size in ('A4','Letter','Legal')),
  color            text not null check (color in ('black_and_white','color')),
  sides            text not null check (sides in ('one_sided','two_sided')),
  status           text not null default 'pending' check (status in ('pending','processing','ready_for_pickup','completed','rejected')),
  submitted_at     timestamptz not null default now(),
  notes            text,
  rejection_reason text
  -- Printing is free, so there is no fee column.
);

create table public.court_slots (
  id         text primary key,                         -- e.g. '16-18'
  label      text not null,                            -- '4:00 PM to 6:00 PM'
  short      text not null,                            -- '4 PM'
  sort_order int not null default 0
);

create sequence public.court_seq;
create table public.court_reservations (
  id               uuid primary key default gen_random_uuid(),
  reference_number text unique not null
                   default 'CRT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.court_seq')::text, 4, '0'),
  resident_id      uuid not null references public.residents(id),
  resident_name    text not null,
  date             date not null,
  slot_id          text not null references public.court_slots(id),
  activity         text not null,
  status           text not null default 'pending' check (status in ('pending','approved','declined','cancelled','completed')),
  submitted_at     timestamptz not null default now(),   -- first come, first served
  notes            text
);
-- Only one APPROVED booking per date and slot. Several pending requests may wait in line.
create unique index court_one_approved_per_slot on public.court_reservations (date, slot_id) where status = 'approved';

create table public.court_closures (
  date   date primary key,
  reason text not null
);

create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  category     text not null check (category in ('Advisory','Health','Event','Program','Emergency')),
  content      text not null,
  date         date not null default current_date,
  author       text not null,
  is_urgent    boolean not null default false,
  target_purok text
);

create table public.knowledge_base (
  id           uuid primary key default gen_random_uuid(),
  category     text not null,
  question     text not null,
  answer       text not null,
  keywords     text[] not null default '{}',
  last_updated timestamptz not null default now()
);

-- Append-only: no one can edit or delete a log entry (no update/delete policies below).
create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  timestamp  timestamptz not null default now(),
  user_id    uuid default auth.uid(),
  user_name  text not null,
  user_role  text not null,
  action     text not null,
  category   text not null check (category in ('Records','Documents','Queue','Security','Configuration')),
  details    text not null default '',
  ip_address text
);
create index on public.audit_logs (timestamp desc);


-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS (used by the security rules)
-- "security definer" lets them read profiles/personnel without looping
-- back into those tables' own rules.
-- ---------------------------------------------------------------------

create function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin','superadmin') from profiles where id = auth.uid()), false)
$$;

-- Can the signed-in person open this admin area?
create function public.has_access(area text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'superadmin' from profiles where id = auth.uid()), false)
      or exists (
        select 1 from personnel p join profiles pr on pr.id = p.profile_id
        where p.profile_id = auth.uid() and pr.role in ('admin','superadmin')
          and p.status = 'active' and area = any(p.access)
      )
$$;

-- The resident record linked to the signed-in person (null until staff link it).
create function public.my_resident_id() returns uuid
language sql stable security definer set search_path = public as $$
  select resident_id from profiles where id = auth.uid()
$$;

-- True when the request comes from the app (a guest or signed-in user), false in the
-- SQL Editor or a server using the service key. Guards below only apply to the app.
create function public.from_app() returns boolean
language sql stable as $$
  select current_user in ('anon', 'authenticated')
$$;

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger residents_updated_at before update on public.residents for each row execute function public.set_updated_at();
create trigger services_updated_at  before update on public.services  for each row execute function public.set_updated_at();
create trigger documents_updated_at before update on public.document_requests for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- 3. AUTH: create a profile for every new sign-up
-- New accounts are always 'citizen'. Make someone staff with:
--   update profiles set role = 'admin', role_title = 'Records Clerk' where email = '...';
-- then add them in personnel (profile_id = their profiles.id).
-- ---------------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 4. GUARDS: stop residents from setting fields only staff should set,
-- even if they call the API directly instead of using the app.
-- ---------------------------------------------------------------------

-- Residents may only change their own contact number and email.
create function public.residents_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('residents')
     and (to_jsonb(new) - array['contact_number','email','updated_at'])
      <> (to_jsonb(old) - array['contact_number','email','updated_at']) then
    raise exception 'Residents can only change their contact number and email.';
  end if;
  return new;
end $$;
create trigger residents_guard before update on public.residents for each row execute function public.residents_guard();

-- New document requests: fee comes from the service, status starts at submitted.
-- Resubmitting a returned request: residents may only change purpose and requirements.
create function public.document_requests_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'submitted';
    new.fee := (select fee from public.services where id = new.document_type);
    new.document_title := (select title from public.services where id = new.document_type);
    new.assigned_staff_id := null; new.assigned_staff_name := null;
    new.staff_notes := null; new.rejection_reason := null; new.completed_at := null;
    new.verification_code := replace(gen_random_uuid()::text, '-', '');
  else
    if new.status not in ('returned','submitted') then
      raise exception 'Only staff can change this request''s status.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object(
      'purpose', new.purpose,
      'requirements_submitted', new.requirements_submitted,
      'status', new.status,
      'updated_at', now()));
  end if;
  return new;
end $$;
create trigger document_requests_guard before insert or update on public.document_requests
  for each row execute function public.document_requests_guard();

-- New reports (residents and guests) always start as received, with no staff fields.
create function public.incident_reports_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('complaints') then
    new.status := 'received';
    new.status_history := jsonb_build_array(jsonb_build_object(
      'status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.'));
    new.assigned_to := null; new.assigned_role := null;
    new.internal_notes := null; new.resolution_summary := null;
    new.reporter_profile_id := auth.uid();
  end if;
  return new;
end $$;
create trigger incident_reports_guard before insert on public.incident_reports
  for each row execute function public.incident_reports_guard();

create function public.print_requests_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('printing') then
    new.status := 'pending'; new.rejection_reason := null;
  end if;
  return new;
end $$;
create trigger print_requests_guard before insert on public.print_requests
  for each row execute function public.print_requests_guard();

-- Residents can book (starts pending) and can cancel their own booking. Nothing else.
create function public.court_reservations_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('court') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.notes := null; new.submitted_at := now();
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
create trigger court_reservations_guard before insert or update on public.court_reservations
  for each row execute function public.court_reservations_guard();


-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- With RLS on, a table returns NOTHING unless a policy below allows it.
-- 'anon' = not signed in (guests). 'authenticated' = signed in.
-- ---------------------------------------------------------------------

alter table public.residents          enable row level security;
alter table public.households         enable row level security;
alter table public.profiles           enable row level security;
alter table public.personnel          enable row level security;
alter table public.officials          enable row level security;
alter table public.services           enable row level security;
alter table public.document_requests  enable row level security;
alter table public.incident_reports   enable row level security;
alter table public.print_requests     enable row level security;
alter table public.court_slots        enable row level security;
alter table public.court_reservations enable row level security;
alter table public.court_closures     enable row level security;
alter table public.announcements      enable row level security;
alter table public.knowledge_base     enable row level security;
alter table public.audit_logs         enable row level security;

-- Residents: you see your own record; staff with "residents" see and manage all.
create policy "residents: read own or staff" on public.residents for select to authenticated
  using (id = public.my_resident_id() or public.has_access('residents'));
create policy "residents: update own contact or staff" on public.residents for update to authenticated
  using (id = public.my_resident_id() or public.has_access('residents'));
create policy "residents: staff add" on public.residents for insert to authenticated
  with check (public.has_access('residents'));
-- No delete policy: residents are archived (status), never deleted.

create policy "households: staff" on public.households for all to authenticated
  using (public.has_access('residents')) with check (public.has_access('residents'));

-- Profiles: you see your own; staff see all; only "users" access can change roles.
create policy "profiles: read own or staff" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy "profiles: user admins update" on public.profiles for update to authenticated
  using (public.has_access('users')) with check (public.has_access('users'));

create policy "personnel: read own or user admins" on public.personnel for select to authenticated
  using (profile_id = auth.uid() or public.has_access('users'));
create policy "personnel: user admins manage" on public.personnel for all to authenticated
  using (public.has_access('users')) with check (public.has_access('users'));

-- Public information: anyone (even guests) can read.
create policy "officials: public read" on public.officials for select to anon, authenticated using (true);
create policy "officials: management" on public.officials for all to authenticated
  using (public.has_access('management')) with check (public.has_access('management'));

create policy "services: public read open ones" on public.services for select to anon, authenticated
  using (available_online or public.is_staff());
create policy "services: management" on public.services for all to authenticated
  using (public.has_access('management')) with check (public.has_access('management'));

create policy "announcements: public read" on public.announcements for select to anon, authenticated using (true);
create policy "announcements: management" on public.announcements for all to authenticated
  using (public.has_access('management')) with check (public.has_access('management'));

create policy "knowledge: public read" on public.knowledge_base for select to anon, authenticated using (true);
create policy "knowledge: management" on public.knowledge_base for all to authenticated
  using (public.has_access('management')) with check (public.has_access('management'));

create policy "court slots: public read" on public.court_slots for select to anon, authenticated using (true);
create policy "court slots: court staff" on public.court_slots for all to authenticated
  using (public.has_access('court')) with check (public.has_access('court'));

create policy "court closures: public read" on public.court_closures for select to anon, authenticated using (true);
create policy "court closures: court staff" on public.court_closures for all to authenticated
  using (public.has_access('court')) with check (public.has_access('court'));

-- Document requests: residents see and create their own; staff with "documents" handle all.
create policy "documents: read own or staff" on public.document_requests for select to authenticated
  using (resident_id = public.my_resident_id() or public.has_access('documents'));
create policy "documents: resident creates own" on public.document_requests for insert to authenticated
  with check (resident_id = public.my_resident_id() or public.has_access('documents'));
create policy "documents: resident resubmits returned, staff update" on public.document_requests for update to authenticated
  using ((resident_id = public.my_resident_id() and status = 'returned') or public.has_access('documents'))
  with check (resident_id = public.my_resident_id() or public.has_access('documents'));

-- Reports: filed through file_report() below (guests too); you see your own; staff with "complaints" see all.
create policy "reports: staff file directly" on public.incident_reports for insert to authenticated
  with check (public.has_access('complaints'));
create policy "reports: read own or staff" on public.incident_reports for select to authenticated
  using (reporter_profile_id = auth.uid() or public.has_access('complaints'));
create policy "reports: staff update" on public.incident_reports for update to authenticated
  using (public.has_access('complaints')) with check (public.has_access('complaints'));

create policy "prints: read own or staff" on public.print_requests for select to authenticated
  using (resident_id = public.my_resident_id() or public.has_access('printing'));
create policy "prints: resident creates own" on public.print_requests for insert to authenticated
  with check (resident_id = public.my_resident_id() or public.has_access('printing'));
create policy "prints: staff update" on public.print_requests for update to authenticated
  using (public.has_access('printing')) with check (public.has_access('printing'));

create policy "court: read own or staff" on public.court_reservations for select to authenticated
  using (resident_id = public.my_resident_id() or public.has_access('court'));
create policy "court: resident books own" on public.court_reservations for insert to authenticated
  with check (resident_id = public.my_resident_id() or public.has_access('court'));
create policy "court: resident cancels own, staff update" on public.court_reservations for update to authenticated
  using ((resident_id = public.my_resident_id() and status in ('pending','approved')) or public.has_access('court'))
  with check (resident_id = public.my_resident_id() or public.has_access('court'));

-- Audit log: any staff action writes a row; only "reports" access can read it; nobody edits or deletes.
create policy "audit: staff write" on public.audit_logs for insert to authenticated
  with check (public.is_staff() and user_id = auth.uid());
create policy "audit: read with reports access" on public.audit_logs for select to authenticated
  using (public.has_access('reports'));


-- ---------------------------------------------------------------------
-- 6. PUBLIC LOOKUPS (safe, limited answers for guests and residents)
-- Call from the app with supabase.rpc('track_report', { ref: 'INC-2026-0001' })
-- ---------------------------------------------------------------------

-- Guest "Track my report": status only, no names, contacts or staff notes.
create function public.track_report(ref text)
returns table (reference_number text, category text, status text, submitted_at timestamptz, last_update timestamptz)
language sql stable security definer set search_path = public as $$
  select r.reference_number, r.category, r.status, r.submitted_at,
         coalesce((r.status_history -> -1 ->> 'updatedAt')::timestamptz, r.submitted_at)
  from incident_reports r where r.reference_number = upper(trim(ref))
$$;

-- QR check on a printed certificate: is this document real?
create function public.verify_document(code text)
returns table (reference_number text, document_title text, resident_name text, status text, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.reference_number, d.document_title, d.resident_name, d.status, d.completed_at
  from document_requests d where d.verification_code = trim(code)
$$;

-- Court calendar: which slots are taken or waiting, without showing who booked them.
create function public.court_availability(from_date date, to_date date)
returns table (date date, slot_id text, status text)
language sql stable security definer set search_path = public as $$
  select c.date, c.slot_id, c.status from court_reservations c
  where c.date between from_date and to_date and c.status in ('pending','approved')
$$;

-- File a report (guests and residents). Returns the reference number to show and track.
-- supabase.rpc('file_report', { report: { category, title, description, location, purok,
--   incident_date_time, reporter_name, reporter_contact, is_anonymous, attachment_paths } })
create function public.file_report(report jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare ref text;
begin
  insert into incident_reports (category, title, description, location, purok, incident_date_time,
    reporter_name, reporter_contact, is_anonymous, attachment_paths, reporter_profile_id, status, status_history)
  values (
    report->>'category', report->>'title', report->>'description', report->>'location', report->>'purok',
    (report->>'incident_date_time')::timestamptz,
    coalesce(report->>'reporter_name', ''), coalesce(report->>'reporter_contact', ''),
    coalesce((report->>'is_anonymous')::boolean, false),
    coalesce(array(select jsonb_array_elements_text(report->'attachment_paths')), '{}'),
    auth.uid(), 'received',
    jsonb_build_array(jsonb_build_object('status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.')))
  returning reference_number into ref;
  return ref;
end $$;

grant execute on function public.file_report(jsonb) to anon, authenticated;
grant execute on function public.track_report(text) to anon, authenticated;
grant execute on function public.verify_document(text) to anon, authenticated;
grant execute on function public.court_availability(date, date) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 7. FILE UPLOADS (print files, requirement photos, report attachments)
-- Private bucket. Files go in a folder named after the user's id:
--   uploads/<user id>/<file name>
-- You see your own files; staff see all.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 10485760)   -- 10 MB per file
on conflict (id) do nothing;

create policy "uploads: add to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "uploads: read own or staff" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy "uploads: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);


-- ---------------------------------------------------------------------
-- 8. STARTER DATA
-- Placeholder values from the demo. The barangay should confirm fees,
-- requirements and court hours (see docs/REDESIGN_NOTES.md).
-- ---------------------------------------------------------------------

insert into public.court_slots (id, label, short, sort_order) values
  ('16-18', '4:00 PM to 6:00 PM', '4 PM', 1),
  ('18-20', '6:00 PM to 8:00 PM', '6 PM', 2),
  ('20-22', '8:00 PM to 10:00 PM', '8 PM', 3);

insert into public.services (id, title, category, description, fee, is_free_for_eligible, eligible_criteria, processing_time, requirements, validity_months) values
  ('barangay_clearance', 'Barangay Clearance', 'Clearance',
   'Official clearance certifying no derogatory record in the barangay. Essential for employment, postal ID, bank transactions, and local requirements.',
   50, true, 'Free for First-Time Jobseekers under Republic Act 11261', '15-30 minutes (Express) or same day',
   array['Valid Government-issued ID or Student ID with current address','Recent Cedula (Community Tax Certificate) for the current year','1x1 or 2x2 formal ID picture'], 6),
  ('certificate_of_residency', 'Certificate of Residency', 'Certification',
   'Attests that the individual has been a resident of the barangay for at least 6 months. Required for school enrollment, utility connections, and bank requirements.',
   30, true, 'Free for registered indigent residents and public school students', '10-20 minutes',
   array['Proof of billing under applicant''s name (Meralco, water, internet) OR HOA / Landlord certification','Valid ID showing your address in the barangay'], 6),
  ('certificate_of_indigency', 'Certificate of Indigency', 'Social Service',
   'Certifies that the resident belongs to a low-income household, allowing access to government financial, medical, educational, or legal assistance.',
   0, true, 'Exempt from all barangay fees by law', 'Same day upon validation',
   array['Purok Leader endorsement or Case Study evaluation','Any valid ID or Philippine National ID (PhilSys)'], 3),
  ('business_clearance', 'Barangay Business Clearance', 'Permit',
   'Mandatory clearance for commercial establishments, sari-sari stores, and home-based businesses operating within the barangay.',
   350, false, 'Based on registered gross capital', '1 to 2 business days',
   array['DTI Business Name Registration or SEC Registration','Lease Contract or Proof of Commercial Space Ownership','Previous year Barangay Business Clearance (if renewal)','Fire Safety Inspection Certificate'], 12),
  ('first_time_jobseeker', 'First-Time Jobseeker Certificate (RA 11261)', 'Certification',
   'Issued pursuant to the First Time Jobseekers Assistance Act, waiving government fees for first-time job application documents.',
   0, true, 'First time job seeker aged 15 and above', '15 minutes',
   array['Oath of Undertaking signed before the Barangay Captain or authorized personnel','School Diploma, Transcript of Records, or Certificate of Graduation','Proof of Barangay Residency'], 12),
  ('good_moral', 'Certificate of Good Moral Character', 'Certification',
   'Affirms that the resident has maintained peaceable and orderly conduct in the community with no pending Lupon Tagapamayapa case.',
   30, true, 'Free for scholarship applicants', '20 minutes',
   array['Valid Government ID','Barangay Police/Tanod Record Check (done internally)'], 6);


-- ---------------------------------------------------------------------
-- 9. SIGN-UP DETAILS AND VERIFICATION (same as migrations/002_signup_fields.sql)
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists mobile  text not null default '',
  add column if not exists address text not null default '',
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending','verified','rejected')),
  add column if not exists verified_at timestamptz;

-- Accounts that are already staff, or already linked to a resident, count as verified.
update public.profiles set verification_status = 'verified', verified_at = now()
where verification_status = 'pending' and (role in ('admin','superadmin') or resident_id is not null);

-- Copy the sign-up form (full name, mobile, address) into the new profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, mobile, address)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    coalesce(new.raw_user_meta_data->>'address', ''));
  return new;
end $$;

-- Staff who handle residents can verify accounts and link them to a resident record.
drop policy if exists "profiles: resident staff verify" on public.profiles;
create policy "profiles: resident staff verify" on public.profiles for update to authenticated
  using (public.has_access('residents')) with check (public.has_access('residents'));

-- ...but only "users" access can change someone's role.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('users')
     and (new.role is distinct from old.role or new.role_title is distinct from old.role_title) then
    raise exception 'Only a super administrator can change account roles.';
  end if;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    new.verified_at := now();
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();


-- ---------------------------------------------------------------------
-- 10. REVIEWING NEW ACCOUNTS (same as migrations/003_account_review.sql)
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists rejection_reason text;

create sequence if not exists public.resident_seq;
alter table public.residents alter column resident_number
  set default 'SA-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.resident_seq')::text, 4, '0');

-- Verifying stamps the date and clears an old rejection reason.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('users')
     and (new.role is distinct from old.role or new.role_title is distinct from old.role_title) then
    raise exception 'Only a super administrator can change account roles.';
  end if;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    new.verified_at := now();
    new.rejection_reason := null;
  end if;
  return new;
end $$;


-- ---------------------------------------------------------------------
-- 11. AUTOMATIC HOUSEHOLD NUMBERS (same as migrations/004_household_numbers.sql)
-- ---------------------------------------------------------------------
create sequence if not exists public.household_seq;
alter table public.households alter column household_number
  set default 'HH-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.household_seq')::text, 4, '0');


-- ---------------------------------------------------------------------
-- 12. "VISIT THE HALL" APPOINTMENTS (same as migrations/005_appointments.sql)
-- ---------------------------------------------------------------------
create sequence if not exists public.appointment_seq;

create table if not exists public.appointments (
  id               uuid primary key default gen_random_uuid(),
  reference_number text unique not null
                   default 'APT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.appointment_seq')::text, 4, '0'),
  resident_id      uuid not null references public.residents(id),
  resident_name    text not null,
  contact_number   text not null default '',
  service_title    text not null,
  date             date not null,
  time_slot        text not null,                     -- e.g. '09:00 AM - 10:00 AM'
  status           text not null default 'confirmed' check (status in ('confirmed','completed','cancelled','rescheduled')),
  submitted_at     timestamptz not null default now()
);
create index if not exists appointments_resident_idx on public.appointments (resident_id);
-- One booking per time on a day (cancelled ones free the time again).
create unique index if not exists appointments_one_per_slot on public.appointments (date, time_slot) where status <> 'cancelled';

-- Residents book (always "confirmed") and may only cancel their own.
create or replace function public.appointments_guard() returns trigger
language plpgsql as $$
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'confirmed'; new.submitted_at := now();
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
drop trigger if exists appointments_guard on public.appointments;
create trigger appointments_guard before insert or update on public.appointments
  for each row execute function public.appointments_guard();

alter table public.appointments enable row level security;
drop policy if exists "appointments: read own or staff" on public.appointments;
create policy "appointments: read own or staff" on public.appointments for select to authenticated
  using (resident_id = public.my_resident_id() or public.has_access('documents'));
drop policy if exists "appointments: resident books own" on public.appointments;
create policy "appointments: resident books own" on public.appointments for insert to authenticated
  with check (resident_id = public.my_resident_id() or public.has_access('documents'));
drop policy if exists "appointments: resident cancels own, staff update" on public.appointments;
create policy "appointments: resident cancels own, staff update" on public.appointments for update to authenticated
  using ((resident_id = public.my_resident_id() and status in ('confirmed','rescheduled')) or public.has_access('documents'))
  with check (resident_id = public.my_resident_id() or public.has_access('documents'));

-- Which times are taken, without showing who booked them.
create or replace function public.appointment_availability(from_date date, to_date date)
returns table (date date, time_slot text)
language sql stable security definer set search_path = public as $$
  select a.date, a.time_slot from appointments a
  where a.date between from_date and to_date and a.status <> 'cancelled'
$$;
grant execute on function public.appointment_availability(date, date) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 13. FILE UPLOADS FOR REQUESTS (same as migrations/006_uploads.sql)
-- ---------------------------------------------------------------------
-- Guests (not signed in) may add report photos, only into the guest folder.
-- Nobody but staff can read them back.
drop policy if exists "uploads: guests add report photos" on storage.objects;
create policy "uploads: guests add report photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = 'guest');

-- Only photos, PDFs and Word files, up to 10 MB each.
update storage.buckets
set allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/heic',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    file_size_limit = 10485760
where id = 'uploads';


-- ---------------------------------------------------------------------
-- 14. STAFF ACCOUNTS (same as migrations/007_staff_accounts.sql)
-- ---------------------------------------------------------------------
-- Link a staff row to the account with the same email (if there is one yet).
create or replace function public.personnel_link_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  if new.profile_id is null then
    select p.id into new.profile_id from profiles p
    where lower(p.email) = new.email
      and not exists (select 1 from personnel x where x.profile_id = p.id and x.id <> new.id)
    limit 1;
  end if;
  return new;
end $$;
drop trigger if exists personnel_link_account on public.personnel;
create trigger personnel_link_account before insert or update on public.personnel
  for each row execute function public.personnel_link_account();

-- Keep the account's role in step with the staff row.
create or replace function public.personnel_sync_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Never leave the barangay without an active super administrator.
  if not exists (select 1 from personnel where role = 'super_admin' and status = 'active' and profile_id is not null)
     and exists (select 1 from profiles where role = 'superadmin') then
    raise exception 'Keep at least one active super administrator.';
  end if;

  -- An account that was unlinked (or the row removed) goes back to being a resident account.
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
drop trigger if exists personnel_sync_role on public.personnel;
create constraint trigger personnel_sync_role after insert or update or delete on public.personnel
  deferrable initially deferred
  for each row execute function public.personnel_sync_role();

-- Staff without "users" access still need the staff list (e.g. "Handled by"), without emails or numbers.
create or replace function public.staff_directory()
returns table (id uuid, name text, "position" text, role text, access text[], status text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.position, p.role, p.access, p.status from personnel p
  where public.is_staff() and p.status <> 'deactivated'
  order by p.name
$$;
grant execute on function public.staff_directory() to authenticated;

-- Super administrators who signed up before this get their own staff row.
insert into public.personnel (profile_id, name, position, role, access, email)
select p.id, coalesce(nullif(p.full_name, ''), p.email), coalesce(nullif(p.role_title, ''), 'Super administrator'), 'super_admin',
       array['documents','complaints','printing','court','residents','management','reports','users'], coalesce(p.email, '')
from public.profiles p
where p.role = 'superadmin' and not exists (select 1 from public.personnel x where x.profile_id = p.id);


-- ---------------------------------------------------------------------
-- 15. STAFF INVITE LINKS (same as migrations/008_staff_invites.sql)
-- ---------------------------------------------------------------------
-- Staff can be added before anyone knows their email; it's filled in when they join.
alter table public.personnel alter column email set default '';

create table if not exists public.staff_invites (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  personnel_id uuid not null references public.personnel(id) on delete cascade,
  created_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  used_at      timestamptz,
  used_by      uuid references public.profiles(id) on delete set null
);
alter table public.staff_invites enable row level security;
-- Only "users" access sees invites (the app makes them through create_staff_invite below).
drop policy if exists "invites: user admins" on public.staff_invites;
create policy "invites: user admins" on public.staff_invites for select to authenticated
  using (public.has_access('users'));

-- A new invite for a staff member (replaces any unused one). Returns the code and when it expires.
create or replace function public.create_staff_invite(staff_id uuid)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.has_access('users') then
    raise exception 'Only a super administrator can invite staff.';
  end if;
  if not exists (select 1 from personnel where id = staff_id and profile_id is null and status <> 'deactivated') then
    raise exception 'This staff member already has an account, or is deactivated.';
  end if;
  delete from staff_invites i where i.personnel_id = staff_id and i.used_at is null;
  -- 10 random letters and numbers from a random UUID, shown as XXXXX-XXXXX.
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into staff_invites (code, personnel_id) values (c, staff_id);
  return query select left(c, 5) || '-' || right(c, 5), now() + interval '7 days';
end $$;
grant execute on function public.create_staff_invite(uuid) to authenticated;

-- What the join page shows before someone signs up. No names of anyone else, no emails.
create or replace function public.check_staff_invite(invite_code text)
returns table (staff_name text, "position" text, status text)
language sql stable security definer set search_path = public as $$
  select p.name, p.position,
         case when i.used_at is not null then 'used'
              when i.expires_at < now() then 'expired'
              when p.status = 'deactivated' or p.profile_id is not null then 'closed'
              else 'ok' end
  from staff_invites i join personnel p on p.id = i.personnel_id
  where i.code = upper(replace(trim(invite_code), '-', ''))
$$;
grant execute on function public.check_staff_invite(text) to anon, authenticated;

-- Use an invite for an account. Internal: called when someone signs up with a code, or by accept_staff_invite.
create or replace function public.claim_staff_invite(invite_code text, account uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare inv staff_invites;
begin
  select * into inv from staff_invites
  where code = upper(replace(trim(invite_code), '-', '')) and used_at is null and expires_at > now()
  for update;
  if not found then return false; end if;
  if exists (select 1 from personnel where profile_id = account) then
    raise exception 'This account is already a staff account.';
  end if;
  update personnel set profile_id = account, email = (select coalesce(email, '') from profiles where id = account)
  where id = inv.personnel_id and profile_id is null and status <> 'deactivated';
  if not found then return false; end if;
  update staff_invites set used_at = now(), used_by = account where id = inv.id;
  return true;
end $$;
revoke all on function public.claim_staff_invite(text, uuid) from public, anon, authenticated;

-- Someone who already has an account opens the link and signs in.
create or replace function public.accept_staff_invite(invite_code text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return public.claim_staff_invite(invite_code, auth.uid());
end $$;
grant execute on function public.accept_staff_invite(text) to authenticated;

-- Signing up from an invite link: the new account becomes the staff account right away.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, mobile, address)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    coalesce(new.raw_user_meta_data->>'address', ''));
  if coalesce(new.raw_user_meta_data->>'staff_invite', '') <> '' then
    perform public.claim_staff_invite(new.raw_user_meta_data->>'staff_invite', new.id);
  end if;
  return new;
end $$;


-- ---------------------------------------------------------------------
-- 16. TRUSTWORTHY AUDIT LOG (same as migrations/009_audit_log.sql)
-- ---------------------------------------------------------------------
-- Runs as the signed-in person (not the owner), so from_app() is true and it reads only their own rows.
create or replace function public.audit_logs_stamp() returns trigger
language plpgsql set search_path = public as $$
declare forwarded text;
begin
  if public.from_app() then
    new.user_id := auth.uid();
    new.timestamp := now();
    select coalesce(nullif(x.name, ''), nullif(p.full_name, ''), p.email, 'Unknown'),
           coalesce(nullif(p.role_title, ''), p.role, 'Staff')
      into new.user_name, new.user_role
      from profiles p left join personnel x on x.profile_id = p.id
     where p.id = auth.uid();
    -- Supabase passes the visitor's address in x-forwarded-for ("client, proxy, ...").
    forwarded := current_setting('request.headers', true)::json ->> 'x-forwarded-for';
    new.ip_address := nullif(trim(split_part(coalesce(forwarded, ''), ',', 1)), '');
  end if;
  return new;
end $$;
drop trigger if exists audit_logs_stamp on public.audit_logs;
create trigger audit_logs_stamp before insert on public.audit_logs
  for each row execute function public.audit_logs_stamp();


-- ---------------------------------------------------------------------
-- 17. LIVE UPDATES (same as migrations/010_realtime.sql)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime; -- Supabase already has it; this is for local copies
  end if;
  -- Not audit_logs: every staff action writes one, and live news of those would only cause reloads.
  foreach t in array array['document_requests', 'incident_reports', 'print_requests', 'court_reservations',
                           'court_closures', 'appointments', 'profiles']
  loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- 18. SECURITY AND PRIVACY FIXES (same as migrations/011_security_fixes.sql)
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 19. PRIORITY ON THE STAFF REQUESTS LIST (same as migrations/012_request_priority.sql,
-- without its step C for older requests)
-- ---------------------------------------------------------------------


-- ---------------------------------------------------------------------
-- A. What the score is built from. Senior and PWD are copied from the resident record when
-- the request is made, so desk staff (who can't open resident records) still see them.
-- ---------------------------------------------------------------------
alter table public.document_requests
  add column if not exists is_senior     boolean not null default false,
  add column if not exists is_pwd        boolean not null default false,
  add column if not exists is_pregnant   boolean not null default false,
  add column if not exists urgent_reason text check (urgent_reason is null or char_length(urgent_reason) <= 300),
  add column if not exists emergency     text not null default 'none'
                                         check (emergency in ('none', 'requested', 'confirmed', 'declined'));


-- ---------------------------------------------------------------------
-- B. Residents may only ask for emergency priority (with a reason). Confirming it, and
-- marking a pregnant resident, is for staff with "documents" access. Runs after
-- document_requests_guard (triggers run in name order).
-- ---------------------------------------------------------------------
-- Senior (marked on the record, or 60 or older, RA 9994) and PWD, read past the residents
-- rules so desk staff and the resident's own request both get them.
create or replace function public.resident_priority_flags(rid uuid, out senior boolean, out pwd boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(r.is_senior, false) or r.birth_date <= current_date - interval '60 years',
         coalesce(r.is_pwd, false)
  from residents r where r.id = rid
$$;
revoke all on function public.resident_priority_flags(uuid) from public, anon;
grant execute on function public.resident_priority_flags(uuid) to authenticated;

-- Not security definer: from_app() must see who is really calling.
create or replace function public.document_requests_priority() returns trigger
language plpgsql as $$
declare
  staff boolean := not public.from_app() or public.has_access('documents');
  f record;
begin
  if tg_op = 'INSERT' then
    select * into f from public.resident_priority_flags(new.resident_id);
    new.is_senior := coalesce(f.senior, false);
    new.is_pwd := coalesce(f.pwd, false);
    new.urgent_reason := nullif(trim(new.urgent_reason), '');
    if not staff then
      new.is_pregnant := false;
      new.emergency := case when new.urgent_reason is null then 'none' else 'requested' end;
    end if;
  elsif not staff then
    new.is_senior := old.is_senior;
    new.is_pwd := old.is_pwd;
    new.is_pregnant := old.is_pregnant;
    new.urgent_reason := old.urgent_reason;
    new.emergency := old.emergency;
  end if;
  return new;
end $$;

drop trigger if exists document_requests_priority on public.document_requests;
create trigger document_requests_priority before insert or update on public.document_requests
  for each row execute function public.document_requests_priority();


-- ---------------------------------------------------------------------
-- D. The weights (Table 3.8). Staff read them; staff with "management" access change them.
-- ---------------------------------------------------------------------
create table if not exists public.priority_weights (
  criterion  text primary key check (criterion in ('emergency', 'senior', 'pwd', 'pregnant', 'appointment')),
  weight     int not null check (weight between 0 and 100),
  updated_at timestamptz not null default now()
);
insert into public.priority_weights (criterion, weight) values
  ('emergency', 50), ('senior', 30), ('pwd', 30), ('pregnant', 30), ('appointment', 20)
on conflict (criterion) do nothing;

alter table public.priority_weights enable row level security;
drop policy if exists "priority weights: staff read" on public.priority_weights;
create policy "priority weights: staff read" on public.priority_weights for select to authenticated
  using ((select public.has_access('documents')) or (select public.has_access('management')));
drop policy if exists "priority weights: management changes" on public.priority_weights;
create policy "priority weights: management changes" on public.priority_weights for update to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));


-- ---------------------------------------------------------------------
-- 20. POSSIBLE DUPLICATE RESIDENT RECORDS (same as migrations/013_duplicate_flags.sql)
-- ---------------------------------------------------------------------

create table if not exists public.duplicate_flags (
  id                  uuid primary key default gen_random_uuid(),
  source_resident_id  uuid not null references public.residents(id) on delete cascade, -- archived if merged
  matched_resident_id uuid not null references public.residents(id) on delete cascade, -- kept if merged
  match_score         int not null check (match_score between 0 and 100),
  matching_fields     text[] not null default '{}',
  status              text not null default 'pending_review'
                      check (status in ('pending_review', 'resolved_merged', 'resolved_kept_separate', 'false_positive')),
  detected_at         timestamptz not null default now(),
  reviewed_by         text,
  reviewed_at         timestamptz,
  resolution_notes    text check (resolution_notes is null or char_length(resolution_notes) <= 1000),
  -- The same pair in either order, so a pair is never flagged twice.
  pair_key            text generated always as (
                        least(source_resident_id::text, matched_resident_id::text) || ':' ||
                        greatest(source_resident_id::text, matched_resident_id::text)) stored,
  constraint duplicate_flags_two_records check (source_resident_id <> matched_resident_id),
  constraint duplicate_flags_one_per_pair unique (pair_key)
);
create index if not exists duplicate_flags_pending_idx on public.duplicate_flags (status) where status = 'pending_review';

-- Who reviewed and when come from the database, not the app.
create or replace function public.duplicate_flags_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.reviewed_by := coalesce((select full_name from public.profiles where id = auth.uid()), new.reviewed_by);
    new.reviewed_at := now();
  end if;
  if tg_op = 'UPDATE' then
    -- The pair and its score stay as detected.
    new.source_resident_id := old.source_resident_id;
    new.matched_resident_id := old.matched_resident_id;
    new.match_score := old.match_score;
    new.matching_fields := old.matching_fields;
    new.detected_at := old.detected_at;
  end if;
  return new;
end $$;
drop trigger if exists duplicate_flags_guard on public.duplicate_flags;
create trigger duplicate_flags_guard before update on public.duplicate_flags
  for each row execute function public.duplicate_flags_guard();

alter table public.duplicate_flags enable row level security;
drop policy if exists "duplicate flags: residents staff read" on public.duplicate_flags;
create policy "duplicate flags: residents staff read" on public.duplicate_flags for select to authenticated
  using ((select public.has_access('residents')));
drop policy if exists "duplicate flags: residents staff add" on public.duplicate_flags;
create policy "duplicate flags: residents staff add" on public.duplicate_flags for insert to authenticated
  with check ((select public.has_access('residents')) and status = 'pending_review');
drop policy if exists "duplicate flags: residents staff review" on public.duplicate_flags;
create policy "duplicate flags: residents staff review" on public.duplicate_flags for update to authenticated
  using ((select public.has_access('residents'))) with check ((select public.has_access('residents')));


-- ---------------------------------------------------------------------
-- 21. DOCUMENT VERIFICATION WITH SHA-256 AND A QR CODE (same as migrations/014_document_hash.sql)
-- ---------------------------------------------------------------------

alter table public.document_requests
  add column if not exists issued_at     timestamptz,
  add column if not exists document_hash text check (document_hash is null or document_hash ~ '^[0-9a-f]{64}$');

-- A. The text that is hashed. The app's demo mode builds the same text (frontend/src/lib/docHash.ts).
create or replace function public.document_hash_input(d public.document_requests) returns text
language sql immutable set search_path = public as $$
  select d.id::text || '|' || d.document_type || '|' || coalesce(d.resident_id::text, '') || '|'
         || coalesce(d.resident_name, '') || '|' || to_char(d.issued_at at time zone 'Asia/Manila', 'YYYY-MM-DD')
$$;

create or replace function public.document_sha256(d public.document_requests) returns text
language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(public.document_hash_input(d), 'UTF8')), 'hex')
$$;

-- B. Issuing. The hash and issue date are set once, by the database, the first time the request
-- is approved. Nobody can write them from the app. ("zz" runs this trigger after the others.)
create or replace function public.document_requests_issue() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.document_hash := old.document_hash;
    new.issued_at := old.issued_at;
  else
    new.document_hash := null;
    new.issued_at := null;
  end if;
  if new.document_hash is null and new.status in ('approved', 'ready_for_release', 'completed') then
    new.issued_at := now();
    new.document_hash := public.document_sha256(new);
  end if;
  return new;
end $$;
drop trigger if exists document_requests_zz_issue on public.document_requests;
create trigger document_requests_zz_issue before insert or update on public.document_requests
  for each row execute function public.document_requests_issue();

-- C. Documents approved before this migration: issued on the day they were approved or completed.
alter table public.document_requests disable trigger documents_updated_at;
alter table public.document_requests disable trigger document_requests_zz_issue;
update public.document_requests d set issued_at = coalesce(d.completed_at, d.updated_at)
  where d.document_hash is null and d.status in ('approved', 'ready_for_release', 'completed');
update public.document_requests d set document_hash = public.document_sha256(d)
  where d.document_hash is null and d.issued_at is not null;
alter table public.document_requests enable trigger document_requests_zz_issue;
alter table public.document_requests enable trigger documents_updated_at;

-- D. Checking a document (anyone, signed in or not). Only what is printed on it comes back,
-- and only for a VALID result.
--   result 'valid'      the record is issued and all hashes match
--   result 'invalid'    the record changed after it was issued, the QR hash is wrong, or it was turned down
--   result 'not_issued' the request is still being processed
--   no row              no document has this code
drop function if exists public.verify_document(text);
create or replace function public.verify_document(code text, qr_hash text default null)
returns table (result text, reference_number text, document_title text, resident_name text, purok text,
               purpose text, issued_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare d public.document_requests;
begin
  select * into d from document_requests r where r.verification_code = lower(trim(code));
  if not found then return; end if;
  if d.status in ('submitted', 'under_review', 'returned') then
    return query select 'not_issued', null::text, null::text, null::text, null::text, null::text, null::timestamptz;
  elsif d.status in ('approved', 'ready_for_release', 'completed')
        and d.document_hash is not null
        and public.document_sha256(d) = d.document_hash
        and (qr_hash is null or lower(trim(qr_hash)) = d.document_hash) then
    return query select 'valid', d.reference_number, d.document_title, d.resident_name, d.purok, d.purpose, d.issued_at;
  else
    return query select 'invalid', null::text, null::text, null::text, null::text, null::text, null::timestamptz;
  end if;
end $$;
revoke execute on function public.verify_document(text, text) from public;
grant execute on function public.verify_document(text, text) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 22. SCREENING AND PRIORITY OF REPORTS (same as migrations/015_report_screening.sql)
-- ---------------------------------------------------------------------

-- A. A category for health and medical concerns (eight categories, as in Table 3.9).
alter table public.incident_reports drop constraint if exists incident_reports_category_check;
alter table public.incident_reports add constraint incident_reports_category_check check (category in (
  'Noise Disturbance', 'Neighbor Dispute', 'Sanitation & Garbage', 'Public Safety / Streetlight',
  'Stray Animal Concern', 'Drainage / Flooding', 'Health or Medical Concern', 'Other Community Concern'));

-- B. Screening results on each report.
alter table public.incident_reports
  add column if not exists urgency          text not null default 'normal' check (urgency in ('normal', 'high', 'urgent')),
  add column if not exists rule_urgency     text not null default 'normal' check (rule_urgency in ('normal', 'high', 'urgent')),
  add column if not exists matched_keywords text[] not null default '{}',
  add column if not exists ai_category      text check (ai_category is null or ai_category in (
    'Noise Disturbance', 'Neighbor Dispute', 'Sanitation & Garbage', 'Public Safety / Streetlight',
    'Stray Animal Concern', 'Drainage / Flooding', 'Health or Medical Concern', 'Other Community Concern')),
  add column if not exists ai_urgency       text check (ai_urgency is null or ai_urgency in ('normal', 'high', 'urgent')),
  add column if not exists related_report_id uuid references public.incident_reports(id) on delete set null,
  add column if not exists similarity       real check (similarity is null or similarity between 0 and 1),
  add column if not exists screened_at      timestamptz;
alter table public.incident_reports drop constraint if exists incident_reports_not_related_to_itself;
alter table public.incident_reports add constraint incident_reports_not_related_to_itself check (related_report_id <> id);
create index if not exists incident_reports_unscreened_idx on public.incident_reports (submitted_at) where screened_at is null;

-- C. Keyword lists. Anyone can read them (the report form uses the urgent list to show emergency
-- hotlines); staff with "management" access change them.
create table if not exists public.report_keywords (
  phrase     text primary key check (char_length(phrase) between 2 and 60),
  level      text not null check (level in ('urgent', 'high')),
  updated_at timestamptz not null default now()
);
alter table public.report_keywords enable row level security;
drop policy if exists "report keywords: everyone reads" on public.report_keywords;
create policy "report keywords: everyone reads" on public.report_keywords for select to anon, authenticated using (true);
drop policy if exists "report keywords: management changes" on public.report_keywords;
create policy "report keywords: management changes" on public.report_keywords for all to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));
grant select on public.report_keywords to anon, authenticated;

-- The starting lists (same as DEFAULT_KEYWORDS in frontend/src/lib/screening.ts).
insert into public.report_keywords (phrase, level)
select p, 'urgent' from unnest(array[
  'fire', 'on fire', 'sunog', 'nasusunog', 'nasunog', 'apoy',
  'drowning', 'drowned', 'nalulunod', 'nalunod',
  'unconscious', 'walang malay', 'nawalan ng malay', 'not breathing', 'hindi humihinga', 'di humihinga',
  'gun', 'baril', 'binaril', 'shooting', 'pamamaril', 'knife', 'kutsilyo', 'itak', 'sinaksak', 'stabbed', 'stabbing',
  'weapon', 'armas', 'severe bleeding', 'bleeding heavily', 'maraming dugo', 'duguan',
  'heart attack', 'atake sa puso', 'stroke', 'electrocuted', 'nakuryente', 'gas leak', 'tagas ng gas',
  'explosion', 'sumabog', 'pagsabog', 'collapsed', 'gumuho', 'landslide', 'trapped', 'naipit',
  'missing child', 'nawawalang bata', 'kidnap', 'dinukot', 'rape', 'ginahasa']) p
union all
select p, 'high' from unnest(array[
  'flood', 'flooding', 'baha', 'bumabaha', 'binaha', 'rising water', 'tumataas ang tubig',
  'fight', 'fighting', 'away', 'nag aaway', 'rambol', 'suntukan', 'injured', 'injury', 'sugatan', 'nasugatan',
  'accident', 'aksidente', 'banggaan', 'nabangga', 'threat', 'threatened', 'nagbabanta', 'pagbabanta',
  'theft', 'stolen', 'nakaw', 'ninakaw', 'magnanakaw', 'robbery', 'holdap', 'snatcher',
  'dog bite', 'nakagat', 'kinagat', 'rabies', 'rabid', 'live wire', 'sparking', 'kable', 'fallen tree',
  'natumbang puno', 'nabuwal', 'open manhole', 'smoke', 'usok', 'sick', 'may sakit', 'nahimatay', 'fainted', 'dengue']) p
on conflict (phrase) do nothing;

-- D. Matching: lowercase, accents removed, letters and digits only, whole words.
create or replace function public.report_norm(t text) returns text
language sql immutable set search_path = public as $$
  select trim(regexp_replace(translate(lower(coalesce(t, '')), 'áàâäãéèêëíìîïóòôöõúùûüñç', 'aaaaaeeeeiiiiooooouuuunc'), '[^a-z0-9]+', ' ', 'g'))
$$;

create or replace function public.report_rule_urgency(t text, out level text, out matched text[])
language sql stable security definer set search_path = public as $$
  with hits as (
    select k.phrase, k.level from report_keywords k
    where public.report_norm(k.phrase) <> ''
      and ' ' || public.report_norm(t) || ' ' like '% ' || public.report_norm(k.phrase) || ' %'
  ), top as (
    select case when exists (select 1 from hits where hits.level = 'urgent') then 'urgent'
                when exists (select 1 from hits) then 'high' else 'normal' end as lvl
  )
  select top.lvl, coalesce(array(select h.phrase from hits h where h.level = top.lvl order by h.phrase), '{}')
  from top
$$;

-- E. On every new or changed report: the keyword level, and the final level. A new report starts
-- unscreened, whatever the sender put in these columns. ("zz" runs this after the other triggers.)
create or replace function public.incident_reports_screen() returns trigger
language plpgsql as $$
declare r record;
begin
  -- What the reporter wrote. (Not the title: the app builds it from the category name, so
  -- "Drainage / Flooding" would always match "flooding".)
  r := public.report_rule_urgency(new.description);
  new.rule_urgency := r.level;
  new.matched_keywords := r.matched;
  if tg_op = 'INSERT' then
    new.ai_category := null; new.ai_urgency := null; new.related_report_id := null;
    new.similarity := null; new.screened_at := null;
  end if;
  new.urgency := case when 'urgent' in (new.rule_urgency, new.ai_urgency) then 'urgent'
                      when 'high' in (new.rule_urgency, new.ai_urgency) then 'high' else 'normal' end;
  return new;
end $$;
drop trigger if exists incident_reports_zz_screen on public.incident_reports;
create trigger incident_reports_zz_screen before insert or update on public.incident_reports
  for each row execute function public.incident_reports_screen();

-- F. Reports filed before this migration get their keyword level (they are screened by the AI
-- when staff next open the app).
update public.incident_reports set rule_urgency = rule_urgency where screened_at is null;

-- ---------------------------------------------------------------------
-- 23. TASK ASSIGNMENT AND SUBSTITUTES (same as migrations/016_task_assignment.sql)
-- ---------------------------------------------------------------------

-- A. Who is in charge of each kind of report (Table 3.9). Roles are matched against an official's
-- position or committee, e.g. 'Barangay Captain' or 'Committee on Peace and Order'.
create table if not exists public.report_roles (
  category      text primary key check (category in (
    'Noise Disturbance', 'Neighbor Dispute', 'Sanitation & Garbage', 'Public Safety / Streetlight',
    'Stray Animal Concern', 'Drainage / Flooding', 'Health or Medical Concern', 'Other Community Concern')),
  primary_roles text[] not null default '{}',
  related_roles text[] not null default '{}',
  updated_at    timestamptz not null default now()
);
alter table public.report_roles enable row level security;
drop policy if exists "report roles: staff read" on public.report_roles;
create policy "report roles: staff read" on public.report_roles for select to authenticated
  using ((select public.has_access('complaints')) or (select public.has_access('management')));
drop policy if exists "report roles: management changes" on public.report_roles;
create policy "report roles: management changes" on public.report_roles for all to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));
revoke all on public.report_roles from anon;
grant select, insert, update, delete on public.report_roles to authenticated;

-- The starting mapping (same as DEFAULT_ROLE_MAP in frontend/src/lib/assignment.ts).
insert into public.report_roles (category, primary_roles, related_roles) values
  ('Noise Disturbance',           '{"Committee on Peace and Order"}',       '{"Barangay Captain"}'),
  ('Neighbor Dispute',            '{"Barangay Captain"}',                   '{"Committee on Peace and Order"}'),
  ('Sanitation & Garbage',        '{"Committee on Health and Sanitation"}', '{"Barangay Captain"}'),
  ('Public Safety / Streetlight', '{"Committee on Public Works"}',          '{"Committee on Peace and Order"}'),
  ('Stray Animal Concern',        '{"Committee on Health and Sanitation"}', '{"Committee on Peace and Order"}'),
  ('Drainage / Flooding',         '{"Committee on Public Works"}',          '{"Committee on Disaster Risk Reduction"}'),
  ('Health or Medical Concern',   '{"Committee on Health and Sanitation"}', '{"Barangay Captain"}'),
  ('Other Community Concern',     '{"Barangay Secretary"}',                 '{"Barangay Captain"}')
on conflict (category) do nothing;

-- A2. The caseload the barangay counts as full (C). One row.
create table if not exists public.assignment_settings (
  id            boolean primary key default true check (id),
  full_caseload int not null default 10 check (full_caseload between 1 and 100),
  updated_at    timestamptz not null default now()
);
alter table public.assignment_settings enable row level security;
drop policy if exists "assignment settings: staff read" on public.assignment_settings;
create policy "assignment settings: staff read" on public.assignment_settings for select to authenticated
  using ((select public.has_access('complaints')) or (select public.has_access('management')));
drop policy if exists "assignment settings: management changes" on public.assignment_settings;
create policy "assignment settings: management changes" on public.assignment_settings for update to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));
revoke all on public.assignment_settings from anon;
grant select, update on public.assignment_settings to authenticated;
insert into public.assignment_settings (id) values (true) on conflict (id) do nothing;

-- B. Who the report was given to, and who the system suggested at that moment. assigned_to keeps
-- the name as shown to residents; it can also be a group such as the tanod or the Lupon.
alter table public.incident_reports
  add column if not exists assigned_official_id    uuid references public.officials(id) on delete set null,
  add column if not exists recommended_official_id uuid references public.officials(id) on delete set null;
create index if not exists incident_reports_assigned_official on public.incident_reports (assigned_official_id)
  where status in ('assigned', 'in_progress', 'hearing_scheduled');

-- C. Residents and guests cannot fill these in when they file (same guard as before, plus the two).
create or replace function public.incident_reports_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('complaints') then
    new.status := 'received';
    new.status_history := jsonb_build_array(jsonb_build_object(
      'status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.'));
    new.assigned_to := null; new.assigned_role := null;
    new.assigned_official_id := null; new.recommended_official_id := null;
    new.resolution_summary := null;
    new.reporter_profile_id := auth.uid();
  end if;
  return new;
end $$;

-- D. Reports assigned before this migration: link them to the official whose name they start with.
update public.incident_reports r
   set assigned_official_id = o.id
  from public.officials o
 where r.assigned_official_id is null
   and r.assigned_to is not null
   and r.assigned_to like o.name || '%'
   and (select count(*) from public.officials o2 where r.assigned_to like o2.name || '%') = 1;

-- ---------------------------------------------------------------------
-- 24. ELIGIBILITY PROGRAMS (same as migrations/017_eligibility_programs.sql)
-- ---------------------------------------------------------------------
create table if not exists public.programs (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(btrim(name)) between 1 and 120),
  description     text not null default '',
  -- [{ "kind": "income", "atMost": 1 }, { "kind": "fourPs" }, ...]
  household_rules jsonb not null default '[]' check (jsonb_typeof(household_rules) = 'array'),
  -- [{ "kind": "senior" }, { "kind": "age", "min": 15, "max": 24 }, ...]
  member_rules    jsonb not null default '[]' check (jsonb_typeof(member_rules) = 'array'),
  status          text not null default 'active' check (status in ('active', 'closed')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.programs enable row level security;
drop policy if exists "programs: records staff" on public.programs;
create policy "programs: records staff" on public.programs for all to authenticated
  using ((select public.has_access('residents'))) with check ((select public.has_access('residents')));
revoke all on public.programs from anon;
grant select, insert, update, delete on public.programs to authenticated;


-- ---------------------------------------------------------------------
-- 25. BUG & SECURITY HARDENING FIXES (idempotent)
-- ---------------------------------------------------------------------

-- 25. Safe JSON header helper (avoids crash when request.headers is '')
create or replace function public.audit_logs_stamp() returns trigger
language plpgsql set search_path = public as $$
declare forwarded text;
begin
  if public.from_app() then
    new.user_id := auth.uid();
    new.timestamp := now();
    select coalesce(nullif(x.name, ''), nullif(p.full_name, ''), p.email, 'Unknown'),
           coalesce(nullif(p.role_title, ''), p.role, 'Staff')
      into new.user_name, new.user_role
      from profiles p left join personnel x on x.profile_id = p.id
     where p.id = auth.uid();
    forwarded := nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for';
    new.ip_address := nullif(trim(split_part(coalesce(forwarded, ''), ',', 1)), '');
  end if;
  return new;
end $$;

-- 25. Fix is_staff(): orphan admins without an active personnel row are not active staff.
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from profiles pr where pr.id = auth.uid() and pr.role = 'superadmin'
             and not exists (select 1 from personnel p where p.profile_id = pr.id and p.status <> 'active'))
      or exists (
           select 1 from personnel p join profiles pr on pr.id = p.profile_id
           where p.profile_id = auth.uid() and pr.role in ('admin','superadmin')
             and p.status = 'active')
$$;

-- 25. Restrict "profiles: resident staff verify" to citizen accounts only.
drop policy if exists "profiles: resident staff verify" on public.profiles;
create policy "profiles: resident staff verify" on public.profiles for update to authenticated
  using ((select public.has_access('residents')) and role = 'citizen')
  with check ((select public.has_access('residents')) and role = 'citizen');

-- 25. Protect super_admin personnel rows from UPDATE and DELETE by non-superadmins.
create or replace function public.personnel_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.from_app() and coalesce(public.my_role(), '') <> 'superadmin' then
    if tg_op = 'DELETE' then
      if old.role = 'super_admin' or ('users' = any(old.access)) then
        raise exception 'Only a super administrator can remove a super administrator or user-management staff.';
      end if;
      return old;
    end if;
    if (tg_op = 'UPDATE' and (old.role = 'super_admin' or ('users' = any(old.access))))
       or (new.role = 'super_admin' and (tg_op = 'INSERT' or old.role is distinct from 'super_admin'))
       or ('users' = any(new.access) and (tg_op = 'INSERT' or not ('users' = any(old.access)))) then
      raise exception 'Only a super administrator can manage super administrator or user-management access.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists personnel_guard on public.personnel;
create trigger personnel_guard before insert or update or delete on public.personnel
  for each row execute function public.personnel_guard();

-- 25. Fix last-superadmin lockout regression when deleting or demoting the only super_admin.
create or replace function public.personnel_sync_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op in ('UPDATE', 'DELETE') and old.role = 'super_admin' and old.status = 'active' and old.profile_id is not null)
     or exists (select 1 from personnel where role = 'super_admin') then
    if not exists (select 1 from personnel where role = 'super_admin' and status = 'active' and profile_id is not null) then
      raise exception 'Keep at least one active super administrator.';
    end if;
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

-- 25. Prevent verified residents from deleting/swapping their approved valid-id.* upload.
drop policy if exists "uploads: delete own" on storage.objects;
create policy "uploads: delete own" on storage.objects for delete to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not (
      coalesce(array_length(storage.foldername(name), 1), 0) = 1
      and name like auth.uid()::text || '/valid-id.%'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.verification_status = 'verified')
    )
  );

-- 25. Guard keep_verified() against non-array JSONB inputs.
create or replace function public.keep_verified(old_reqs jsonb, new_reqs jsonb) returns jsonb
language sql immutable set search_path = public as $$
  with
    old_arr as (select case when jsonb_typeof(old_reqs) = 'array' then old_reqs else '[]'::jsonb end as v),
    new_arr as (select case when jsonb_typeof(new_reqs) = 'array' then new_reqs else '[]'::jsonb end as v)
  select coalesce(jsonb_agg(r || jsonb_build_object('verified', coalesce((
           select (o ->> 'verified')::boolean from old_arr, jsonb_array_elements(old_arr.v) o
           where o ->> 'name' = r ->> 'name' and coalesce(o ->> 'filePath', '') = coalesce(r ->> 'filePath', '')
           limit 1), false))), '[]'::jsonb)
  from new_arr, jsonb_array_elements(new_arr.v) r
$$;

-- 25. Fix document_requests_guard(): Manila timezone, available_online check, INSERT past-date check,
--      exemption reason check, and preserve appointment_time on resubmission.
create or replace function public.document_requests_guard() returns trigger
language plpgsql as $$
declare
  today_ph date := (now() at time zone 'Asia/Manila')::date;
  svc record;
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select fee, title, is_free_for_eligible, available_online into svc
      from public.services where id = new.document_type;
    if not found or not coalesce(svc.available_online, false) then
      raise exception 'This document service is not available online.';
    end if;
    if new.appointment_date is not null and new.appointment_date < today_ph then
      raise exception 'Pick today or a later day.';
    end if;
    new.status := 'submitted';
    new.fee := svc.fee;
    new.document_title := svc.title;
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    new.purok := coalesce((select purok from public.residents where id = new.resident_id), new.purok);
    if new.is_free_due_to_exemption
       and (not coalesce(svc.is_free_for_eligible, false)
            or (coalesce(svc.fee, 0) > 0 and char_length(trim(coalesce(new.exemption_reason, ''))) = 0)) then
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
    if new.appointment_date is not null and new.appointment_date < today_ph then
      raise exception 'Pick today or a later day.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object(
      'purpose', new.purpose,
      'contact_number', new.contact_number,
      'appointment_date', new.appointment_date,
      'appointment_time', new.appointment_time,
      'resident_note', new.resident_note,
      'requirements_submitted', public.keep_verified(old.requirements_submitted, new.requirements_submitted),
      'status', new.status,
      'updated_at', now()));
  end if;
  return new;
end $$;

-- 25. Fix court_reservations_guard() & appointments_guard(): Manila dates, 60-day window, no cancelling past events.
create or replace function public.court_reservations_guard() returns trigger
language plpgsql as $$
declare today_ph date := (now() at time zone 'Asia/Manila')::date;
begin
  if not public.from_app() or public.has_access('court') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.date < today_ph then
      raise exception 'Pick today or a later day.';
    end if;
    if new.date > today_ph + 60 then
      raise exception 'You can book the court up to 60 days ahead.';
    end if;
    new.status := 'pending'; new.notes := null; new.submitted_at := now();
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    if exists (select 1 from public.court_closures where date = new.date) then
      raise exception 'The court is closed on that date.';
    end if;
  else
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel your booking.';
    end if;
    if old.date < today_ph then
      raise exception 'You can''t cancel a booking that has already passed.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object('status', 'cancelled'));
  end if;
  return new;
end $$;

create or replace function public.appointments_guard() returns trigger
language plpgsql as $$
declare today_ph date := (now() at time zone 'Asia/Manila')::date;
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.date < today_ph then
      raise exception 'Pick today or a later day.';
    end if;
    new.status := 'confirmed'; new.submitted_at := now();
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
    if extract(isodow from new.date) > 5 then
      raise exception 'The hall is open Monday to Friday. Pick a weekday.';
    end if;
  else
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel your appointment.';
    end if;
    if old.date < today_ph then
      raise exception 'You can''t cancel an appointment that has already passed.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object('status', 'cancelled'));
  end if;
  return new;
end $$;

-- 25. Fix file_report(): safe JSON header cast, path traversal guard, title/purok validation,
--       and do not store auth.uid() in reporter_profile_id when is_anonymous = true.
create or replace function public.file_report(report jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  ref text;
  ip text := nullif(trim(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), '');
  paths text[] := coalesce(array(select jsonb_array_elements_text(report -> 'attachment_paths')), '{}');
  p text;
  anon_flag boolean := coalesce((report ->> 'is_anonymous')::boolean, false);
begin
  if char_length(trim(coalesce(report ->> 'title', ''))) not between 1 and 200
     or char_length(trim(coalesce(report ->> 'description', ''))) not between 15 and 4000
     or char_length(trim(coalesce(report ->> 'location', ''))) not between 1 and 300
     or char_length(coalesce(report ->> 'purok', '')) > 120
     or char_length(coalesce(report ->> 'reporter_name', '')) > 120
     or char_length(coalesce(report ->> 'reporter_contact', '')) > 40 then
    raise exception 'Some details are too long or missing. Check the report and try again.';
  end if;
  if array_length(paths, 1) > 5 then
    raise exception 'Attach up to 5 photos.';
  end if;
  foreach p in array paths loop
    if p like '%..%' or not (p like 'guest/%' or (auth.uid() is not null and p like auth.uid()::text || '/reports/%')) then
      raise exception 'Attach only photos you added to this report.';
    end if;
  end loop;
  if auth.uid() is null or anon_flag then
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
    report ->> 'category', trim(report ->> 'title'), trim(report ->> 'description'), trim(report ->> 'location'), report ->> 'purok',
    (report ->> 'incident_date_time')::timestamptz,
    case when anon_flag then '' else coalesce(report ->> 'reporter_name', '') end,
    case when anon_flag then '' else coalesce(report ->> 'reporter_contact', '') end,
    anon_flag,
    paths,
    case when anon_flag then null else auth.uid() end,
    'received',
    jsonb_build_array(jsonb_build_object('status', 'received', 'updatedAt', now(), 'updatedBy', 'System', 'note', 'Report received.')),
    ip)
  returning reference_number into ref;
  return ref;
end $$;
grant execute on function public.file_report(jsonb) to anon, authenticated;

-- 25. Keep knowledge_base.last_updated accurate on every update.
create or replace function public.knowledge_base_touch() returns trigger
language plpgsql as $$
begin
  new.last_updated := now();
  return new;
end $$;
drop trigger if exists knowledge_base_touch on public.knowledge_base;
create trigger knowledge_base_touch before update on public.knowledge_base
  for each row execute function public.knowledge_base_touch();


-- ---------------------------------------------------------------------
-- 26. EMPLOYED PLATFORM CAPABILITIES (idempotent)
--     Notifications, Duplicate Flags, Barangay Settings & Hall Closures,
--     Payment/Expiry columns, Server-side Audit Triggers, and Atomic RPCs.
-- ---------------------------------------------------------------------

-- 26. Persistent notifications table
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  body       text not null default '' check (char_length(body) <= 1000),
  kind       text not null default 'info',
  ref_id     text,
  tab        text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "notifications: read own" on public.notifications;
create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "notifications: mark own read" on public.notifications;
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "notifications: staff insert" on public.notifications;
create policy "notifications: staff insert" on public.notifications for insert to authenticated
  with check ((select public.is_staff()));

-- 26. Barangay settings & hall closures tables
create table if not exists public.barangay_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);
alter table public.barangay_settings enable row level security;
drop policy if exists "barangay settings: public read" on public.barangay_settings;
create policy "barangay settings: public read" on public.barangay_settings for select to anon, authenticated
  using (true);
drop policy if exists "barangay settings: management write" on public.barangay_settings;
create policy "barangay settings: management write" on public.barangay_settings for all to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));

create table if not exists public.hall_closures (
  date       date primary key,
  reason     text not null check (char_length(trim(reason)) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.hall_closures enable row level security;
drop policy if exists "hall closures: public read" on public.hall_closures;
create policy "hall closures: public read" on public.hall_closures for select to anon, authenticated
  using (true);
drop policy if exists "hall closures: management write" on public.hall_closures;
create policy "hall closures: management write" on public.hall_closures for all to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));

-- Enforce hall_closures inside appointments_guard()
create or replace function public.appointments_guard() returns trigger
language plpgsql as $$
declare today_ph date := (now() at time zone 'Asia/Manila')::date;
begin
  if not public.from_app() or public.has_access('documents') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.date < today_ph then
      raise exception 'Pick today or a later day.';
    end if;
    if extract(isodow from new.date) > 5 then
      raise exception 'The hall is open Monday to Friday. Pick a weekday.';
    end if;
    if exists (select 1 from public.hall_closures where date = new.date) then
      raise exception 'The barangay hall is closed on that date.';
    end if;
    new.status := 'confirmed'; new.submitted_at := now();
    new.resident_name := coalesce(public.resident_full_name(new.resident_id), new.resident_name);
  else
    if new.status <> 'cancelled' then
      raise exception 'You can only cancel your appointment.';
    end if;
    if old.date < today_ph then
      raise exception 'You can''t cancel an appointment that has already passed.';
    end if;
    new := jsonb_populate_record(old, jsonb_build_object('status', 'cancelled'));
  end if;
  return new;
end $$;

-- 26. Payment & issuance tracking columns on document_requests
alter table public.document_requests
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'paid', 'exempt')),
  add column if not exists amount_paid numeric(10,2) not null default 0,
  add column if not exists or_number text,
  add column if not exists paid_at timestamptz,
  add column if not exists issued_at timestamptz,
  add column if not exists expires_at timestamptz;

-- 26. Server-side audit trigger for sensitive mutations (cannot be bypassed by direct API calls)
create or replace function public.audit_sensitive_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor_id uuid := auth.uid();
  actor_name text := 'System';
  actor_role text := 'System';
  summary text;
begin
  if actor_id is not null then
    select coalesce(nullif(x.name, ''), nullif(p.full_name, ''), p.email, 'Staff'),
           coalesce(nullif(p.role_title, ''), p.role, 'Staff')
      into actor_name, actor_role
      from profiles p left join personnel x on x.profile_id = p.id
     where p.id = actor_id;
  end if;
  summary := format('%s on %s (id=%s)', tg_op, tg_table_name,
    coalesce(case when tg_op = 'DELETE' then to_jsonb(old) ->> 'id' else to_jsonb(new) ->> 'id' end, 'n/a'));
  insert into public.audit_logs (user_id, user_name, user_role, action, category, details)
  values (
    actor_id,
    actor_name,
    actor_role,
    format('DB %s %s', tg_op, tg_table_name),
    case when tg_table_name in ('personnel', 'profiles', 'staff_invites') then 'Security'
         when tg_table_name in ('services', 'court_closures', 'hall_closures') then 'Configuration'
         else 'Records' end,
    summary
  );
  return null;
end $$;

drop trigger if exists audit_personnel_change on public.personnel;
create trigger audit_personnel_change after insert or update or delete on public.personnel
  for each row execute function public.audit_sensitive_change();

drop trigger if exists audit_services_change on public.services;
create trigger audit_services_change after insert or update or delete on public.services
  for each row execute function public.audit_sensitive_change();

drop trigger if exists audit_staff_invites_change on public.staff_invites;
create trigger audit_staff_invites_change after insert or update or delete on public.staff_invites
  for each row execute function public.audit_sensitive_change();

-- 26. Atomic create_resident_and_link() RPC (prevents orphaned resident records)
create or replace function public.create_resident_and_link(p_profile_id uuid, p_resident jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_num text;
  v_birth date := (p_resident ->> 'birth_date')::date;
begin
  if not public.has_access('residents') then
    raise exception 'Your account does not have access to verify residents.';
  end if;
  insert into public.residents (
    first_name, middle_name, last_name, birth_date, gender, civil_status,
    address, purok, contact_number, email, is_senior
  ) values (
    trim(p_resident ->> 'first_name'),
    nullif(trim(coalesce(p_resident ->> 'middle_name', '')), ''),
    trim(p_resident ->> 'last_name'),
    v_birth,
    p_resident ->> 'gender',
    p_resident ->> 'civil_status',
    trim(p_resident ->> 'address'),
    p_resident ->> 'purok',
    coalesce(p_resident ->> 'contact_number', ''),
    nullif(trim(coalesce(p_resident ->> 'email', '')), ''),
    extract(year from age(current_date, v_birth)) >= 60
  )
  returning id, resident_number into v_id, v_num;

  update public.profiles
     set resident_id = v_id,
         verification_status = 'verified',
         rejection_reason = null,
         verified_at = now()
   where id = p_profile_id and role = 'citizen';

  if not found then
    raise exception 'Citizen account not found.';
  end if;
  return v_num;
end $$;
grant execute on function public.create_resident_and_link(uuid, jsonb) to authenticated;

-- 26. Rejected citizen re-application RPC
create or replace function public.reapply_verification(p_full_name text, p_mobile text, p_address text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set full_name = trim(p_full_name),
         mobile = trim(p_mobile),
         address = trim(p_address),
         verification_status = 'pending',
         rejection_reason = null
   where id = auth.uid()
     and role = 'citizen'
     and verification_status = 'rejected';
  if not found then
    raise exception 'Only a turned-down resident account can re-apply.';
  end if;
end $$;
grant execute on function public.reapply_verification(text, text, text) to authenticated;


-- ---------------------------------------------------------------------
-- 27. PERFORMANCE INDEXES & SCHEMA HYGIENE (idempotent)
-- ---------------------------------------------------------------------
create extension if not exists pg_trgm;

-- Profiles & account review / linking
create index if not exists profiles_role_status_verified_idx
  on public.profiles (role, verification_status, verified_at desc);
create index if not exists profiles_lower_email_idx
  on public.profiles (lower(email));
create index if not exists profiles_full_name_trgm_idx
  on public.profiles using gin (full_name gin_trgm_ops);

-- Residents & fuzzy/duplicate lookup
create index if not exists residents_status_last_name_idx
  on public.residents (status, last_name, id);
create index if not exists residents_contact_idx
  on public.residents (contact_number);
create index if not exists residents_lower_email_idx
  on public.residents (lower(email)) where email is not null;
create index if not exists residents_last_name_trgm_idx
  on public.residents using gin (last_name gin_trgm_ops);
create index if not exists residents_first_name_trgm_idx
  on public.residents using gin (first_name gin_trgm_ops);
create index if not exists residents_number_trgm_idx
  on public.residents using gin (resident_number gin_trgm_ops);

-- Request tables (loadRequests ordering + availability RPCs)
create index if not exists document_requests_submitted_idx
  on public.document_requests (submitted_at desc, id);
create index if not exists incident_reports_submitted_idx
  on public.incident_reports (submitted_at desc, id);
create index if not exists print_requests_submitted_idx
  on public.print_requests (submitted_at desc, id);
create index if not exists court_reservations_submitted_idx
  on public.court_reservations (submitted_at desc, id);
create index if not exists court_reservations_date_slot_idx
  on public.court_reservations (date, slot_id);
create index if not exists appointments_submitted_idx
  on public.appointments (submitted_at desc, id);
create index if not exists appointments_date_idx
  on public.appointments (date);
create index if not exists staff_invites_unused_personnel_idx
  on public.staff_invites (personnel_id) where used_at is null;

-- JSONB array type guards
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'document_requests_reqs_is_array') then
    alter table public.document_requests
      add constraint document_requests_reqs_is_array check (jsonb_typeof(requirements_submitted) = 'array') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'incident_reports_history_is_array') then
    alter table public.incident_reports
      add constraint incident_reports_history_is_array check (jsonb_typeof(status_history) = 'array') not valid;
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 28. OPTIONAL SMS THROUGH SEMAPHORE (same as migrations/018_sms.sql)
--     Off unless the server has a Semaphore key and management turns it on.
-- ---------------------------------------------------------------------
-- Settings table (also created by schema.sql section 26; repeated so this file runs on its own).
create table if not exists public.barangay_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);
alter table public.barangay_settings enable row level security;
drop policy if exists "barangay settings: public read" on public.barangay_settings;
create policy "barangay settings: public read" on public.barangay_settings for select to anon, authenticated
  using (true);
drop policy if exists "barangay settings: management write" on public.barangay_settings;
create policy "barangay settings: management write" on public.barangay_settings for all to authenticated
  using ((select public.has_access('management'))) with check ((select public.has_access('management')));
insert into public.barangay_settings (key, value) values ('sms_enabled', 'false') on conflict (key) do nothing;

-- Whether a resident wants status texts. No row = no texts.
create table if not exists public.sms_optins (
  profile_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  opted_in   boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.sms_optins enable row level security;
drop policy if exists "sms optins: own or staff read" on public.sms_optins;
create policy "sms optins: own or staff read" on public.sms_optins for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_staff()));
drop policy if exists "sms optins: own insert" on public.sms_optins;
create policy "sms optins: own insert" on public.sms_optins for insert to authenticated
  with check (profile_id = (select auth.uid()));
drop policy if exists "sms optins: own update" on public.sms_optins;
create policy "sms optins: own update" on public.sms_optins for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));

-- One row per text the server tried to send. The number is stored masked.
create table if not exists public.sms_log (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('request', 'report', 'assigned', 'test')),
  ref_id     text not null,
  ref_status text not null default '',
  reference  text not null default '',
  to_masked  text not null default '',
  state      text not null default 'sending' check (state in ('sending', 'sent', 'failed')),
  error      text,
  sent_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint sms_log_once unique (kind, ref_id, ref_status)
);
create index if not exists sms_log_created_idx on public.sms_log (created_at desc);
alter table public.sms_log enable row level security;
-- Management sees every text; other staff see the ones they triggered (the server reads the row back).
drop policy if exists "sms log: management read" on public.sms_log;
create policy "sms log: management read" on public.sms_log for select to authenticated
  using ((select public.has_access('management')) or sent_by = (select auth.uid()));
-- Staff may log status texts; only management may send a test text.
drop policy if exists "sms log: staff insert" on public.sms_log;
create policy "sms log: staff insert" on public.sms_log for insert to authenticated
  with check ((select public.is_staff()) and (kind <> 'test' or (select public.has_access('management'))) and sent_by = (select auth.uid()));
drop policy if exists "sms log: sender updates own" on public.sms_log;
create policy "sms log: sender updates own" on public.sms_log for update to authenticated
  using (sent_by = (select auth.uid()) and state = 'sending') with check (sent_by = (select auth.uid()));
