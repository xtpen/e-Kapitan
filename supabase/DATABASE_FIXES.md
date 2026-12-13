# Fixing the database (security and privacy fixes, migration 011)

This guide applies the database half of the fixes from the code review. The app half is already in the code. **Do both on the same day**, because each half expects the other.

Time needed: about 15 minutes. You need to be an owner or admin of the team's Supabase project.

---

## What this fixes, in plain words

| Problem | Before | After |
|---|---|---|
| Staff notes on reports | A resident could read the private staff note on their own report | Notes live in a separate table only staff with "Complaints" access can open |
| ID photos | Every staff account could open every resident's ID | Staff open only the files their job needs (IDs need "Residents" access) |
| Staff account takeover | Someone who signed up first with a staff member's email became that staff member | A staff record links only to an account whose email is **confirmed** |
| Account details | Every staff account could read every resident's mobile and address | Only staff with "Residents" or "Users" access |
| Account edits | Staff who verify accounts could change other details, even their own role | They can only verify, reject or link; only a super admin can make super admins |
| Removed staff | On-leave or deactivated staff kept their access | Access ends when their status is not "Active" |
| Names on requests | A resident could send a request under any name | The name and purok come from the resident record |
| Requirements | A resident could mark their own papers "verified" | Only staff can |
| Fix-and-resend | The new pick-up day, mobile number and note were lost | All saved; staff see the "Resident's note" |
| Guest reports | Anyone could flood the system with reports and photos | Length limits, own photos only, at most 5 per 15 minutes from one place |
| Guest tracking | Only INC numbers could be tracked | REQ, PRT, CRT and APT numbers too (status only, never names) |
| QR check | Showed papers that were not issued yet | Only approved, ready or released papers |
| First super admin | The "keep one super admin" rule blocked adding the very first one | Works on a new project |
| Half-made resident | If linking failed, an empty resident record stayed | It can be removed (within 1 hour, only if nobody is linked) |

---

## Step 1. Back up first

1. Open [supabase.com/dashboard](https://supabase.com/dashboard) and choose the eKapitan project.
2. **Database → Backups**. On a paid plan, check that a backup from today exists. On the free plan, go to **Table Editor**, and for `profiles`, `personnel`, `incident_reports` and `document_requests` choose **Export → CSV**.

## Step 2. Check that the earlier migrations are in

The fix needs migrations **002 to 010** first. In **SQL Editor → New query**, run:

```sql
select
  to_regclass('public.appointments')   is not null as has_005,
  to_regclass('public.staff_invites')  is not null as has_008,
  exists (select 1 from pg_trigger where tgname = 'audit_logs_stamp') as has_009;
```

All three should be `true`. If one is `false`, run the missing files from `supabase/migrations/` in number order first.

## Step 3. Run the fix

1. In VS Code, open `supabase/migrations/011_security_fixes.sql` and copy **all** of it (Ctrl+A, Ctrl+C).
2. In Supabase: **SQL Editor → New query**, paste it, and press **Run**.
3. You should see **"Success. No rows returned"**.

It is safe to run again if something went wrong halfway.

> If you ever set up a brand-new project, run `supabase/schema.sql` instead. It already includes this fix (section 18).

## Step 4. Check that it worked

Run this in a new query. Every line should say `true`:

```sql
select 'staff notes table'          as check, to_regclass('public.incident_report_notes') is not null as ok
union all
select 'old notes column removed',  not exists (select 1 from information_schema.columns
        where table_name = 'incident_reports' and column_name = 'internal_notes')
union all
select 'resident note column',      exists (select 1 from information_schema.columns
        where table_name = 'document_requests' and column_name = 'resident_note')
union all
select 'guest tracking function',   exists (select 1 from pg_proc where proname = 'track_request')
union all
select 'file rule',                 exists (select 1 from pg_policies
        where tablename = 'objects' and policyname = 'uploads: read own or staff with access')
union all
select 'old file rule removed',     not exists (select 1 from pg_policies
        where tablename = 'objects' and policyname = 'uploads: read own or staff')
union all
select 'staff guard',               exists (select 1 from pg_trigger where tgname = 'personnel_guard');
```

## Step 5. Put the new app online

Deploy the frontend (and backend) from the same commit as this guide, the way you normally do. Until you do:
- staff notes on reports won't load in the old app;
- "Fix and resend" in the old app still loses the note.

## Step 6. Check the sign-in settings

In **Authentication → Sign In / Providers → Email**:
- **Confirm email: ON.** The staff takeover fix depends on it.
- **Secure email change: ON.**

In **Authentication → URL Configuration**, the **Site URL** must be the live app address (needed for confirmation and reset emails).

## Step 7. Make sure you have a super admin

Only a super admin can manage staff accounts now. Check:

```sql
select p.email, p.role, s.role as staff_role, s.status, s.access
from profiles p left join personnel s on s.profile_id = p.id
where p.role in ('admin', 'superadmin');
```

**If nobody has `superadmin`:** have that person sign up in the app and confirm their email, then run this (put their email in both places):

```sql
update profiles set role = 'superadmin'
where email = 'captain@example.com';

insert into personnel (profile_id, name, position, role, access, email, status)
select id, full_name, 'Punong Barangay', 'super_admin',
       array['documents','complaints','printing','court','residents','management','reports','users'],
       email, 'active'
from profiles where email = 'captain@example.com'
on conflict (profile_id) do update
  set role = 'super_admin', status = 'active', access = excluded.access;
```

They sign out and in again, and see **Users & permissions** in the Admin sidebar.

**Every admin needs a staff record.** An admin with no row in `personnel` now sees an empty sidebar, because they have no access areas. The super admin fixes this in **Admin → Users & permissions** by adding them and ticking what they handle.

## Step 8. Try it

Use test accounts, not real residents:

1. **Resident:** send a document request. "Sent!" appears only after the tracking number arrives.
2. **Staff:** return it with a note. As the resident, fix and resend it with a new pick-up day and a note. As staff, the request shows the **Resident's note** and the new day.
3. **Staff:** add a staff note on a report. As the resident who filed it, open the report: the note is **not** there.
4. **Guest:** Track a REQ number. Only the status shows, never a name.
5. **Staff with only "Court" access:** open a resident's ID in Admin → Accounts. It should fail.

---

## Also recommended (not in the code)

- **CAPTCHA for guest reports.** The fix limits each place to 5 reports per 15 minutes, but a determined person can change networks. Supabase supports hCaptcha / Turnstile under **Authentication → Attack Protection**. Wiring it into guest reports is a small follow-up.
- **Ask Kap limit.** The backend now allows 12 questions per minute per address. If it is hosted behind a proxy (Cloud Run, Render, Nginx), set `TRUST_PROXY=1` in the backend's environment settings so each visitor is counted separately.
- **Old staff notes** are copied into the new table automatically the first time the fix runs, then the old column is removed. Nothing to do; running the fix again finds nothing left to copy.
- **Run SQL as the project owner, in the SQL Editor.** The editor isn't a signed-in app user, so the new guards don't block the Step 7 commands. The same commands sent from the app would be refused unless a super admin sends them, as intended.

## If something goes wrong

| What you see | What to do |
|---|---|
| `relation "public.appointments" does not exist` | Step 2: run the missing earlier migrations first |
| `permission denied` when running the SQL | You are not an owner/admin of the project; ask the person who made it |
| An admin sees an empty sidebar | Step 7: give them a staff record with access areas |
| Staff can't open IDs | Give them **Residents** access in Users & permissions |
| Guest tracking says "could not find" for a real number | The fix isn't run yet (Step 3), or the number has a typo |
| "Too many reports" for real residents at the hall's Wi-Fi | Many people share one address there. Ask them to file while signed in (10 per 15 minutes each), or raise the number 5 in `file_report` in the migration and run it again |
