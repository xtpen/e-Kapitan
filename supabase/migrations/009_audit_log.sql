-- =====================================================================
-- 009: a trustworthy audit log (Admin → Audit logs)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- The app sends what happened; the database fills in WHO and WHEN from
-- the signed-in account, so nobody can log an action under another
-- name or another time. The address the request came from is kept too.
-- Entries can't be changed or deleted (there are no policies for that).
-- =====================================================================

-- Runs as the signed-in person (not the owner), so from_app() is true and it reads only their own rows.
create or replace function public.audit_logs_stamp() returns trigger
language plpgsql set search_path = public as $$
declare forwarded text;
begin
  if public.from_app() then
    new.user_id := auth.uid();
    new.timestamp := now();
    select coalesce(nullif(x.name, ''), nullif(p.full_name, ''), p.email, 'Unknown'),
           coalesce(nullif(p.role_title, ''), p.role, 'Staff')
      into new.user_name, new.user_role
      from profiles p left join personnel x on x.profile_id = p.id
     where p.id = auth.uid();
    -- Supabase passes the visitor's address in x-forwarded-for ("client, proxy, ...").
    forwarded := current_setting('request.headers', true)::json ->> 'x-forwarded-for';
    new.ip_address := nullif(trim(split_part(coalesce(forwarded, ''), ',', 1)), '');
  end if;
  return new;
end $$;
drop trigger if exists audit_logs_stamp on public.audit_logs;
create trigger audit_logs_stamp before insert on public.audit_logs
  for each row execute function public.audit_logs_stamp();
