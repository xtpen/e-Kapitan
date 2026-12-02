-- =====================================================================
-- 007: staff accounts (Admin → Users & permissions)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- How a staff account works:
--   1. The person signs up in the app with their own email and password.
--   2. A super administrator adds them here with the same email.
--      The database links the two and makes the account a staff account
--      (role "admin", or "superadmin" for a super administrator).
--   3. Deactivating makes it an ordinary resident account again, so they
--      lose staff screens and files at once. "On leave" keeps the account
--      but opens no areas (has_access needs status = 'active').
-- The last active super administrator can't be removed or demoted.
-- =====================================================================

-- Link a staff row to the account with the same email (if there is one yet).
create or replace function public.personnel_link_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  if new.profile_id is null then
    select p.id into new.profile_id from profiles p
    where lower(p.email) = new.email
      and not exists (select 1 from personnel x where x.profile_id = p.id and x.id <> new.id)
    limit 1;
  end if;
  return new;
end $$;
drop trigger if exists personnel_link_account on public.personnel;
create trigger personnel_link_account before insert or update on public.personnel
  for each row execute function public.personnel_link_account();

-- Keep the account's role in step with the staff row.
create or replace function public.personnel_sync_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Never leave the barangay without an active super administrator.
  if not exists (select 1 from personnel where role = 'super_admin' and status = 'active' and profile_id is not null)
     and exists (select 1 from profiles where role = 'superadmin') then
    raise exception 'Keep at least one active super administrator.';
  end if;

  -- An account that was unlinked (or the row removed) goes back to being a resident account.
  if tg_op <> 'INSERT' and old.profile_id is not null
     and (tg_op = 'DELETE' or new.profile_id is distinct from old.profile_id) then
    update profiles set role = 'citizen', role_title = 'Resident' where id = old.profile_id;
  end if;

  if tg_op <> 'DELETE' and new.profile_id is not null then
    update profiles set
      role = case when new.status = 'deactivated' then 'citizen'
                  when new.role = 'super_admin' then 'superadmin'
                  else 'admin' end,
      role_title = case when new.status = 'deactivated' then 'Resident' else new.position end,
      verification_status = 'verified'
    where id = new.profile_id;
  end if;
  return null;
end $$;
drop trigger if exists personnel_sync_role on public.personnel;
create constraint trigger personnel_sync_role after insert or update or delete on public.personnel
  deferrable initially deferred
  for each row execute function public.personnel_sync_role();

-- Staff without "users" access still need the staff list (e.g. "Handled by"), without emails or numbers.
create or replace function public.staff_directory()
returns table (id uuid, name text, "position" text, role text, access text[], status text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.position, p.role, p.access, p.status from personnel p
  where public.is_staff() and p.status <> 'deactivated'
  order by p.name
$$;
grant execute on function public.staff_directory() to authenticated;

-- Super administrators who signed up before this get their own staff row.
insert into public.personnel (profile_id, name, position, role, access, email)
select p.id, coalesce(nullif(p.full_name, ''), p.email), coalesce(nullif(p.role_title, ''), 'Super administrator'), 'super_admin',
       array['documents','complaints','printing','court','residents','management','reports','users'], coalesce(p.email, '')
from public.profiles p
where p.role = 'superadmin' and not exists (select 1 from public.personnel x where x.profile_id = p.id);
