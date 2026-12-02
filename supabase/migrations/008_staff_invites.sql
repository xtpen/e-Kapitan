-- =====================================================================
-- 008: staff invite links (Admin → Users & permissions → Invite)
--
-- Run this ONCE in Supabase → SQL Editor, after 007. (A fresh project only
-- needs schema.sql, which already includes it.) Safe to run twice.
--
-- A super administrator adds a staff member and creates an invite link
-- (…/?join=7KQ2M-9XA4B). Whoever opens it either signs up or signs in,
-- and their account becomes that staff member's account. A code works
-- once and for 7 days, so nobody becomes staff just by knowing an email.
-- =====================================================================

-- Staff can be added before anyone knows their email; it's filled in when they join.
alter table public.personnel alter column email set default '';

create table if not exists public.staff_invites (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  personnel_id uuid not null references public.personnel(id) on delete cascade,
  created_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  used_at      timestamptz,
  used_by      uuid references public.profiles(id) on delete set null
);
alter table public.staff_invites enable row level security;
-- Only "users" access sees invites (the app makes them through create_staff_invite below).
drop policy if exists "invites: user admins" on public.staff_invites;
create policy "invites: user admins" on public.staff_invites for select to authenticated
  using (public.has_access('users'));

-- A new invite for a staff member (replaces any unused one). Returns the code and when it expires.
create or replace function public.create_staff_invite(staff_id uuid)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.has_access('users') then
    raise exception 'Only a super administrator can invite staff.';
  end if;
  if not exists (select 1 from personnel where id = staff_id and profile_id is null and status <> 'deactivated') then
    raise exception 'This staff member already has an account, or is deactivated.';
  end if;
  delete from staff_invites i where i.personnel_id = staff_id and i.used_at is null;
  -- 10 random letters and numbers from a random UUID, shown as XXXXX-XXXXX.
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into staff_invites (code, personnel_id) values (c, staff_id);
  return query select left(c, 5) || '-' || right(c, 5), now() + interval '7 days';
end $$;
grant execute on function public.create_staff_invite(uuid) to authenticated;

-- What the join page shows before someone signs up. No names of anyone else, no emails.
create or replace function public.check_staff_invite(invite_code text)
returns table (staff_name text, "position" text, status text)
language sql stable security definer set search_path = public as $$
  select p.name, p.position,
         case when i.used_at is not null then 'used'
              when i.expires_at < now() then 'expired'
              when p.status = 'deactivated' or p.profile_id is not null then 'closed'
              else 'ok' end
  from staff_invites i join personnel p on p.id = i.personnel_id
  where i.code = upper(replace(trim(invite_code), '-', ''))
$$;
grant execute on function public.check_staff_invite(text) to anon, authenticated;

-- Use an invite for an account. Internal: called when someone signs up with a code, or by accept_staff_invite.
create or replace function public.claim_staff_invite(invite_code text, account uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare inv staff_invites;
begin
  select * into inv from staff_invites
  where code = upper(replace(trim(invite_code), '-', '')) and used_at is null and expires_at > now()
  for update;
  if not found then return false; end if;
  if exists (select 1 from personnel where profile_id = account) then
    raise exception 'This account is already a staff account.';
  end if;
  update personnel set profile_id = account, email = (select coalesce(email, '') from profiles where id = account)
  where id = inv.personnel_id and profile_id is null and status <> 'deactivated';
  if not found then return false; end if;
  update staff_invites set used_at = now(), used_by = account where id = inv.id;
  return true;
end $$;
revoke all on function public.claim_staff_invite(text, uuid) from public, anon, authenticated;

-- Someone who already has an account opens the link and signs in.
create or replace function public.accept_staff_invite(invite_code text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return public.claim_staff_invite(invite_code, auth.uid());
end $$;
grant execute on function public.accept_staff_invite(text) to authenticated;

-- Signing up from an invite link: the new account becomes the staff account right away.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, mobile, address)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'mobile', ''),
    coalesce(new.raw_user_meta_data->>'address', ''));
  if coalesce(new.raw_user_meta_data->>'staff_invite', '') <> '' then
    perform public.claim_staff_invite(new.raw_user_meta_data->>'staff_invite', new.id);
  end if;
  return new;
end $$;
