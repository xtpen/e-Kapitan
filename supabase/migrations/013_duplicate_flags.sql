-- =====================================================================
-- 013 POSSIBLE DUPLICATE RESIDENT RECORDS (Chapter 3, "Duplicate Resident Record Detection")
-- Run once in the Supabase SQL Editor, after 012. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- The app compares names (Jaro-Winkler), birth dates and addresses when staff add or edit a
-- resident, or check all records, and saves pairs that may be the same person here. Staff with
-- "residents" access review each pair. Nothing is merged or deleted automatically.
-- =====================================================================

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
