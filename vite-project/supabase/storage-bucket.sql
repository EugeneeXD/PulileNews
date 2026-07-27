-- Run this in Supabase Dashboard → SQL Editor (fixes "Bucket not found")
-- Creates the public bucket used when users submit concern photos.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'concern-images',
  'concern-images',
  true,
  10485760,
  array['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Allow uploads and reads for the anon key (Firebase auth is on the app side)
drop policy if exists "concern images public read" on storage.objects;
create policy "concern images public read" on storage.objects
  for select using (bucket_id = 'concern-images');

drop policy if exists "concern images anon insert" on storage.objects;
create policy "concern images anon insert" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'concern-images');

drop policy if exists "concern images anon update" on storage.objects;
create policy "concern images anon update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'concern-images');

drop policy if exists "concern images anon delete" on storage.objects;
create policy "concern images anon delete" on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'concern-images');
