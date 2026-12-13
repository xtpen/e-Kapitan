-- =====================================================================
-- 014 DOCUMENT VERIFICATION WITH SHA-256 AND A QR CODE (Chapter 3, "Document Verification")
-- Run once in the Supabase SQL Editor, after 013. Safe to run again.
-- Deploy the app version from the same commit at the same time.
--
-- When staff approve a document request, the database stores the SHA-256 hash of
--   request id | document type | resident id | resident name | issue date (Philippine time)
-- The printed document carries a QR code with a link to ?verify=<code>&h=<hash>.
-- Checking a document recomputes the hash from the stored record: VALID only when the
-- recomputed hash, the stored hash and the hash in the QR code are the same.
-- This is record matching. It does not detect changes to a printed copy, and it does not
-- replace the signature of the barangay official.
-- =====================================================================

alter table public.document_requests
  add column if not exists issued_at     timestamptz,
  add column if not exists document_hash text check (document_hash is null or document_hash ~ '^[0-9a-f]{64}$');

-- A. The text that is hashed. The app's demo mode builds the same text (frontend/src/lib/docHash.ts).
create or replace function public.document_hash_input(d public.document_requests) returns text
language sql immutable set search_path = public as $$
  select d.id::text || '|' || d.document_type || '|' || coalesce(d.resident_id::text, '') || '|'
         || coalesce(d.resident_name, '') || '|' || to_char(d.issued_at at time zone 'Asia/Manila', 'YYYY-MM-DD')
$$;

create or replace function public.document_sha256(d public.document_requests) returns text
language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(public.document_hash_input(d), 'UTF8')), 'hex')
$$;

-- B. Issuing. The hash and issue date are set once, by the database, the first time the request
-- is approved. Nobody can write them from the app. ("zz" runs this trigger after the others.)
create or replace function public.document_requests_issue() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.document_hash := old.document_hash;
    new.issued_at := old.issued_at;
  else
    new.document_hash := null;
    new.issued_at := null;
  end if;
  if new.document_hash is null and new.status in ('approved', 'ready_for_release', 'completed') then
    new.issued_at := now();
    new.document_hash := public.document_sha256(new);
  end if;
  return new;
end $$;
drop trigger if exists document_requests_zz_issue on public.document_requests;
create trigger document_requests_zz_issue before insert or update on public.document_requests
  for each row execute function public.document_requests_issue();

-- C. Documents approved before this migration: issued on the day they were approved or completed.
alter table public.document_requests disable trigger documents_updated_at;
alter table public.document_requests disable trigger document_requests_zz_issue;
update public.document_requests d set issued_at = coalesce(d.completed_at, d.updated_at)
  where d.document_hash is null and d.status in ('approved', 'ready_for_release', 'completed');
update public.document_requests d set document_hash = public.document_sha256(d)
  where d.document_hash is null and d.issued_at is not null;
alter table public.document_requests enable trigger document_requests_zz_issue;
alter table public.document_requests enable trigger documents_updated_at;

-- D. Checking a document (anyone, signed in or not). Only what is printed on it comes back,
-- and only for a VALID result.
--   result 'valid'      the record is issued and all hashes match
--   result 'invalid'    the record changed after it was issued, the QR hash is wrong, or it was turned down
--   result 'not_issued' the request is still being processed
--   no row              no document has this code
drop function if exists public.verify_document(text);
create or replace function public.verify_document(code text, qr_hash text default null)
returns table (result text, reference_number text, document_title text, resident_name text, purok text,
               purpose text, issued_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare d public.document_requests;
begin
  select * into d from document_requests r where r.verification_code = lower(trim(code));
  if not found then return; end if;
  if d.status in ('submitted', 'under_review', 'returned') then
    return query select 'not_issued', null::text, null::text, null::text, null::text, null::text, null::timestamptz;
  elsif d.status in ('approved', 'ready_for_release', 'completed')
        and d.document_hash is not null
        and public.document_sha256(d) = d.document_hash
        and (qr_hash is null or lower(trim(qr_hash)) = d.document_hash) then
    return query select 'valid', d.reference_number, d.document_title, d.resident_name, d.purok, d.purpose, d.issued_at;
  else
    return query select 'invalid', null::text, null::text, null::text, null::text, null::text, null::timestamptz;
  end if;
end $$;
revoke execute on function public.verify_document(text, text) from public;
grant execute on function public.verify_document(text, text) to anon, authenticated;
