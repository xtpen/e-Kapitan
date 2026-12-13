-- =====================================================================
-- 012 PRIORITY ON THE STAFF REQUESTS LIST (Chapter 3, "Queue Prioritization with Explanation")
-- Run once in the Supabase SQL Editor, after 011. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- Staff see document requests ordered by a priority score, with the reasons shown:
--   emergency (only after staff confirm it), senior citizen (RA 9994), person with
--   disability (RA 10754), pregnant (marked by staff), hall visit booked for today.
--
--   A. New columns on document_requests, filled from the resident record
--   B. Residents can say a request is urgent; only staff can confirm it or mark pregnancy
--   C. Existing requests get their senior/PWD status
--   D. The weights, which the barangay can change (Document requests → Priority weights)
-- =====================================================================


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
-- C. Requests made before this migration. (updated_at is left alone, so residents don't
-- see every old request as "updated".)
-- ---------------------------------------------------------------------
alter table public.document_requests disable trigger documents_updated_at;
update public.document_requests d
   set is_senior = f.senior, is_pwd = f.pwd
  from public.residents r, public.resident_priority_flags(r.id) f
 where r.id = d.resident_id;
alter table public.document_requests enable trigger documents_updated_at;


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
