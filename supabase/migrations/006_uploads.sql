-- =====================================================================
-- 006: file uploads for requests (report photos, ID photos, print files)
--
-- Run this ONCE in Supabase → SQL Editor. (A fresh project only needs
-- schema.sql, which already includes it.) Safe to run twice.
--
-- Files go in the private "uploads" bucket:
--   <user id>/requests/<request id>/...   ID photo for a document request
--   <user id>/prints/<request id>/...     file to print
--   <user id>/reports/...                 photos for a problem report
--   guest/<random id>/...                 photos from guests (no account)
-- People read only their own folder; staff read everything.
-- =====================================================================

-- Guests (not signed in) may add report photos, only into the guest folder.
-- Nobody but staff can read them back.
drop policy if exists "uploads: guests add report photos" on storage.objects;
create policy "uploads: guests add report photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = 'guest');

-- Only photos, PDFs and Word files, up to 10 MB each.
update storage.buckets
set allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/heic',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    file_size_limit = 10485760
where id = 'uploads';
