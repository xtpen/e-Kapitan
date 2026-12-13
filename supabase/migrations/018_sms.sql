-- =====================================================================
-- 018 OPTIONAL SMS THROUGH SEMAPHORE (Chapter 1 Scope; Chapter 3 System Requirements)
-- Run once in the Supabase SQL Editor, after 017. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- SMS is off unless BOTH are true:
--   1. the server has a Semaphore key (SEMAPHORE_API_KEY in backend/.env or the host's settings), and
--   2. staff with management access turned it on (barangay_settings key 'sms_enabled' = 'true').
-- Residents choose for themselves whether they want texts (sms_optins). The server, not the app,
-- writes the text and reads the number, so nobody can send other messages on the barangay's credits.
-- Every text is written to sms_log first; a request or report is texted once per status at most.
-- =====================================================================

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
