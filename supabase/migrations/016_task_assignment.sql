-- =====================================================================
-- 016 TASK ASSIGNMENT AND SUBSTITUTES (Chapter 3, "AI-Assisted Task Assignment and Substitute Suggestion")
-- Run once in the Supabase SQL Editor, after 015. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- The app recommends who should handle a report: Score = 0.6 × RoleScore + 0.4 × LoadScore, with
-- LoadScore = 1 − min(open reports, C) ÷ C (frontend/src/lib/assignment.ts). The roles for each
-- report category (Table 3.9) and C, the caseload counted as full, are kept here so the barangay
-- can change them. Officials marked "On Leave (Absent)" get a substitute.
-- Staff confirm or change every recommendation; the report keeps who was suggested and who was
-- chosen, so the agreement rate in Chapter 3 can be measured.
-- =====================================================================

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
