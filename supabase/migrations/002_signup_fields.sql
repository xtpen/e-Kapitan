-- =====================================================================
-- 002: sign-up details and account verification
--
-- Run this ONCE in Supabase → SQL Editor if you already ran schema.sql
-- before November 30, 2026. (A fresh project only needs schema.sql,
-- which already includes these changes.)
--
-- Adds to each account: mobile number, home address, and whether staff
-- have verified the person ('pending' → 'verified' or 'rejected').
-- Staff with "residents" access verify accounts and link them to a
-- resident record. Only "users" access (superadmin) can change roles.
-- =====================================================================

alter table public.profiles
  add column if not exists mobile  text not null default '',
  add column if not exists address text not null default '',
  add column if not exists verification_status text not null default 'pending'
    check (verification_status in ('pending','verified','rejected')),
  add column if not exists verified_at timestamptz;

-- Accounts that are already staff, or already linked to a resident, count as verified.
update public.profiles set verification_status = 'verified', verified_at = now()
where verification_status = 'pending' and (role in ('admin','superadmin') or resident_id is not null);

-- Copy the sign-up form (full name, mobile, address) into the new profile.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, mobile, address)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    coalesce(new.raw_user_meta_data->>'address', ''));
  return new;
end $$;

-- Staff who handle residents can verify accounts and link them to a resident record.
drop policy if exists "profiles: resident staff verify" on public.profiles;
create policy "profiles: resident staff verify" on public.profiles for update to authenticated
  using (public.has_access('residents')) with check (public.has_access('residents'));

-- ...but only "users" access can change someone's role.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if public.from_app() and not public.has_access('users')
     and (new.role is distinct from old.role or new.role_title is distinct from old.role_title) then
    raise exception 'Only a super administrator can change account roles.';
  end if;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    new.verified_at := now();
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();
