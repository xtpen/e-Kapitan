-- =====================================================================
-- 004: automatic household numbers (Admin → Residents → Add resident)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- When staff add a resident as the head of a new household, the
-- household gets the next number: HH-2026-0001, HH-2026-0002, ...
-- =====================================================================

create sequence if not exists public.household_seq;
alter table public.households alter column household_number
  set default 'HH-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.household_seq')::text, 4, '0');
