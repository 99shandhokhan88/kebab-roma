-- Bucket (SPEC §3). verifications: privato, lettura solo admin. review-photos: pubblico.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('verifications', 'verifications', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('review-photos', 'review-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- verifications: upload solo in {uid}/..., lettura solo admin, l'autore può cancellare i propri file
create policy "verifications_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'verifications' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "verifications_select_admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'verifications' and (select public.is_admin()));
create policy "verifications_delete_own_folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'verifications' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- review-photos: lettura pubblica (il bucket è public), scrittura e cancellazione nella propria cartella
create policy "review_photos_select_all" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'review-photos');
create policy "review_photos_insert_own_folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "review_photos_delete_own_folder" on storage.objects
  for delete to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
