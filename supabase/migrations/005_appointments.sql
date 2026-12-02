-- =====================================================================
-- 005: "Visit the hall" appointments
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- Residents book a weekday time to skip the line. They see and cancel
-- their own bookings; staff with "documents" access see and manage all.
-- Everyone can see which times are already taken (not who took them).
-- =====================================================================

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
