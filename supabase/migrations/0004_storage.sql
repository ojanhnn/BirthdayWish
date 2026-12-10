-- BirthdayWish: bucket + kebijakan Storage.
-- Konvensi path privat: {user_id}/{order_id}/{nama-file}. Folder pertama WAJIB = auth.uid().

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('template-assets', 'template-assets', true,  2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('birthday-photos', 'birthday-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs',  'payment-proofs',  false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- template-assets (publik baca, admin tulis)
create policy "template_assets_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'template-assets');
create policy "template_assets_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'template-assets' and (select public.is_admin()));
create policy "template_assets_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'template-assets' and (select public.is_admin()))
  with check (bucket_id = 'template-assets' and (select public.is_admin()));
create policy "template_assets_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'template-assets' and (select public.is_admin()));

-- ---------------------------------------------------------------- birthday-photos (privat)
create policy "birthday_photos_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'birthday-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "birthday_photos_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'birthday-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "birthday_photos_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'birthday-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "birthday_photos_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'birthday-photos' and (select public.is_admin()));
-- Pengunjung boleh membuat signed URL HANYA untuk foto dari website yang sudah terbit.
create policy "birthday_photos_published_select" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'birthday-photos'
    and exists (
      select 1 from public.site_photos sp
      join public.birthday_sites s on s.id = sp.site_id
      where sp.storage_path = objects.name and s.is_published
    )
  );

-- ---------------------------------------------------------------- payment-proofs (privat)
create policy "payment_proofs_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "payment_proofs_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Pelanggan hanya boleh menghapus bukti yang belum menjadi bagian pembayaran pending/terverifikasi.
create policy "payment_proofs_owner_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.payments p
      where p.proof_path = objects.name and p.status in ('pending', 'verified')
    )
  );
create policy "payment_proofs_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (select public.is_admin()));
create policy "payment_proofs_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and (select public.is_admin()));
