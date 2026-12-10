-- BirthdayWish: hak akses + Row Level Security.
-- Prinsip: tolak semua dulu, buka seminimal mungkin. Dua lapis:
--   1) GRANT per tabel/kolom (kolom sensitif tidak bisa ditulis klien sama sekali)
--   2) RLS per baris (pelanggan hanya miliknya, admin lewat is_admin())

-- Fungsi trigger internal tidak boleh dipanggil klien.
revoke all on function public.handle_new_user(), public.sync_profile_email(),
  public.orders_before_insert(), public.birthday_sites_before_insert(), public.site_photos_before_insert()
  from public, anon, authenticated;

-- ---------------------------------------------------------------- tutup semua hak bawaan
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

alter table public.profiles       enable row level security;
alter table public.templates      enable row level security;
alter table public.orders         enable row level security;
alter table public.birthday_sites enable row level security;
alter table public.site_photos    enable row level security;
alter table public.payments       enable row level security;
alter table public.app_settings   enable row level security;

-- ---------------------------------------------------------------- GRANT
-- Pengunjung (anon): hanya konten terbit. owner_id dan order_id sengaja tidak diberikan.
grant select on public.templates to anon;
grant select (id, slug, template_id, recipient_name, sender_name, message, extra_messages, music, is_published, published_at, created_at)
  on public.birthday_sites to anon;
grant select (id, site_id, storage_path, sort_order) on public.site_photos to anon;
grant select on public.app_settings to anon;

-- Pengguna masuk (authenticated)
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;      -- 'role' TIDAK bisa diubah via API

grant select, insert, update, delete on public.templates to authenticated; -- RLS: tulis hanya admin

grant select on public.orders to authenticated;
grant insert (user_id, template_id) on public.orders to authenticated;     -- harga/status/kode diisi trigger
grant delete on public.orders to authenticated;                            -- RLS: milik sendiri & belum dibayar

grant select on public.birthday_sites to authenticated;
grant insert (order_id, owner_id, template_id, slug, recipient_name, sender_name, message, extra_messages, music)
  on public.birthday_sites to authenticated;
grant update (recipient_name, sender_name, message, extra_messages, music)
  on public.birthday_sites to authenticated;                               -- is_published/slug tidak bisa diubah

grant select, delete on public.site_photos to authenticated;
grant insert (site_id, storage_path, sort_order) on public.site_photos to authenticated;
grant update (sort_order) on public.site_photos to authenticated;

grant select on public.payments to authenticated;                          -- tulis hanya lewat RPC

grant select, insert, update, delete on public.app_settings to authenticated; -- RLS: tulis hanya admin

-- ---------------------------------------------------------------- profiles
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_select_admin on public.profiles for select to authenticated
  using ((select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------- templates
-- Semua template terbaca (termasuk yang dinonaktifkan) agar website lama tetap tampil; is_active hanya menutup pesanan baru.
create policy templates_read_all on public.templates for select to anon, authenticated
  using (true);
create policy templates_admin_all on public.templates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------- orders
create policy orders_select on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy orders_insert_own on public.orders for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy orders_delete_own_unpaid on public.orders for delete to authenticated
  using (user_id = (select auth.uid()) and status in ('awaiting_payment', 'rejected'));

-- ---------------------------------------------------------------- birthday_sites
create policy sites_read_published on public.birthday_sites for select to anon, authenticated
  using (is_published);
create policy sites_select_owner_admin on public.birthday_sites for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy sites_insert_own on public.birthday_sites for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );
create policy sites_update_own on public.birthday_sites for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------- site_photos
create policy photos_read_published on public.site_photos for select to anon, authenticated
  using (exists (select 1 from public.birthday_sites s where s.id = site_id and s.is_published));
create policy photos_select_owner_admin on public.site_photos for select to authenticated
  using ((select public.is_admin())
         or exists (select 1 from public.birthday_sites s where s.id = site_id and s.owner_id = (select auth.uid())));
create policy photos_insert_own on public.site_photos for insert to authenticated
  with check (exists (select 1 from public.birthday_sites s where s.id = site_id and s.owner_id = (select auth.uid())));
create policy photos_update_own on public.site_photos for update to authenticated
  using (exists (select 1 from public.birthday_sites s where s.id = site_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.birthday_sites s where s.id = site_id and s.owner_id = (select auth.uid())));
create policy photos_delete_own on public.site_photos for delete to authenticated
  using (exists (select 1 from public.birthday_sites s where s.id = site_id and s.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------- payments (baca saja; tulis lewat RPC)
create policy payments_select on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------- app_settings
create policy settings_read_public on public.app_settings for select to anon
  using (visibility = 'public');
create policy settings_read_authenticated on public.app_settings for select to authenticated
  using (visibility in ('public', 'authenticated') or (select public.is_admin()));
create policy settings_admin_write on public.app_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
