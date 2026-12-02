-- =====================================================================
-- 010: live updates (Supabase Realtime)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- The app is told the moment these tables change, so staff see new
-- requests and residents see staff decisions without waiting.
-- Realtime follows the same access rules as everything else: each person
-- only hears about rows they're allowed to read.
-- =====================================================================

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
