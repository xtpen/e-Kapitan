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
