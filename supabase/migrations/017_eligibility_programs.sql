-- =====================================================================
-- 017 HOUSEHOLD PROFILING AND ELIGIBILITY MATCHING (Chapter 3, "Household Profiling and Eligibility Matching (Rule-Based AI)")
-- Run once in the Supabase SQL Editor, after 016. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- Staff set up a barangay program (e.g. senior citizen assistance) with its rules. The app checks
-- every household against them (frontend/src/lib/eligibility.ts) and lists who qualifies, with the
-- reason for each, as a draft for officials to verify. Households with missing data (no income
-- bracket) are listed for checking instead of being left out.
-- Only staff with access to resident records can see or change programs; exports are audited.
-- =====================================================================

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
