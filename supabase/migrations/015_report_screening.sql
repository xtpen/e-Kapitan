-- =====================================================================
-- 015 SCREENING AND PRIORITY OF REPORTS (Chapter 3, "AI Incident Screening and Prioritization")
-- Run once in the Supabase SQL Editor, after 014. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- When a report is filed, the database matches its text against keyword lists the barangay can
-- edit (urgent / high) and sets the rule-based level. Staff browsers then ask the AI model for a
-- category and level (text masked by the backend) and look for a similar open report; they save
-- that here. The final urgency is always the higher of the keyword level and the AI level.
-- Everything here is advisory: staff decide what happens to each report.
-- =====================================================================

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
