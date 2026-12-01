-- =====================================================================
-- 003: reviewing new accounts (Admin → Residents → New accounts)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes these changes.)
--
-- Adds:
--   - profiles.rejection_reason: why staff couldn't verify an account,
--     shown to the resident.
--   - automatic resident numbers (SA-2026-0001, SA-2026-0002, ...) for
--     resident records staff create while verifying an account.
-- Safe to run twice.
-- =====================================================================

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
