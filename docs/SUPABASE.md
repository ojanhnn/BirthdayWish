# Integrasi Supabase (Tahap 2)

## Menjalankan
1. Buat project di Supabase, lalu jalankan berurutan isi `supabase/migrations/0001` sampai `0005` (SQL Editor, atau `supabase db push`).
2. `cp .env.example .env`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (kunci anon/publishable saja).
3. `npm install && npm run dev`. Tanpa `.env`, aplikasi tetap jalan dalam mode demo localStorage.
4. Daftar lewat aplikasi, lalu jadikan akun itu admin (sekali, lewat SQL Editor; API sengaja tidak bisa mengubah peran):
   `update public.profiles set role = 'admin' where email = 'email-kamu@contoh.com';`
5. Authentication > Providers > Email: atur "Confirm email" sesuai kebutuhan. Bila aktif, setelah daftar pengguna diminta konfirmasi lewat email.
6. Isi rekening dan QRIS: ubah baris `payment_info` di tabel `app_settings` (set `configured` menjadi `true`).

## Struktur
| Lokasi | Isi |
|---|---|
| `src/config/supabase.js` | Baca env, tolak service_role/secret key |
| `src/supabase.js` | Klien Supabase tunggal |
| `src/services/auth.js` / `db.js` / `storage.js` | Layanan terpisah untuk auth, database, storage |
| `src/services/demo.js` | Mode demo localStorage (dipakai bila Supabase belum dikonfigurasi) |
| `src/store.js` | Fasad: halaman hanya memanggil ini; memilih Supabase atau demo |
| `supabase/migrations/` | Skema, RPC, RLS, storage, seed |

## Model keamanan
- **RLS aktif di 7 tabel**; hak default `anon`/`authenticated` dicabut lalu diberikan seminimal mungkin (per kolom).
- **Peran**: kolom `profiles.role` tidak punya hak UPDATE untuk klien. Profil dibuat trigger dengan peran `customer`; metadata signup diabaikan. Admin hanya dibuat lewat SQL.
- **Harga/status/kode pesanan**: diisi trigger server; klien hanya boleh mengirim `user_id` dan `template_id`. Perubahan status hanya lewat RPC `submit_payment` (pelanggan) dan `review_payment` (admin).
- **Publikasi**: `is_published` hanya diubah `review_payment`. Pengunjung (`anon`) hanya membaca situs terbit, tanpa kolom `owner_id`/`order_id`.
- **Storage**: `birthday-photos` dan `payment-proofs` privat dengan path `{user_id}/{order_id}/{uuid}.jpg`; foto situs terbit boleh dibuat signed URL-nya oleh pengunjung, bukti bayar hanya pemilik dan admin. `template-assets` publik, tulis hanya admin. Batas 5 MB (2 MB untuk template) dan MIME gambar.
- Pengecekan `user.role` di frontend hanya kosmetik; yang menegakkan adalah RLS.

## Catatan dan batas
- Katalog template di frontend masih dari `src/templates.js` (desain tetap). Harga yang berlaku selalu dari tabel `templates` saat pesanan dibuat.
- Menghapus pesanan menghapus baris terkait (cascade) dan file Storage (best effort). File yatim lain belum dibersihkan otomatis.
- Checkout, pembayaran, dan dashboard admin baru disambungkan seperlunya; pendalaman ada di tahap berikutnya (`BACKEND_TODO` di `src/config.js`).

## Cek manual setelah migrasi
- Pelanggan A tidak melihat pesanan/foto/bukti pelanggan B.
- `update profiles set role='admin'` lewat API pelanggan ditolak (permission denied).
- `insert into orders (..., price_idr)` lewat API ditolak; harga selalu dari template.
- `anon` hanya bisa `select` situs dengan `is_published = true`.

## Tahap 3: Autentikasi
- **Fitur**: daftar (nama, email, kata sandi), masuk, keluar, validasi form per field, pesan error/sukses, sesi persisten (`persistSession` + auto refresh), proteksi halaman, redirect otomatis, profil di tabel `profiles`, halaman `/profile` (ubah nama, telepon, kata sandi).
- **Kode**: `src/services/auth.js` (satu-satunya pemanggil Supabase Auth), `src/guards.js` (`requireAuth`, `guestOnly`, `safeNext`), `src/validation.js`, `src/forms.js`, `src/pages/auth.js`, `src/pages/profile.js`.
- **Keamanan**: kata sandi hanya dikelola Supabase Auth; peran selalu `customer` (trigger `handle_new_user`, metadata klien diabaikan); klien hanya boleh mengubah `full_name` dan `phone`; build gagal bila service_role/secret key ada di env `VITE_*`.
- **Konfigurasi Supabase**: Authentication > URL Configuration, tambahkan `http://localhost:5173/login` dan URL produksi `/login` ke Redirect URLs (tautan konfirmasi email). Disarankan atur minimum password length = 8 di Auth > Providers > Email.
- **Pengujian**: `npm test` (validasi, guard, alur mode demo). Uji RLS di Supabase: `supabase/tests/auth_rls_check.sql`.
- Keluar hanya mengakhiri sesi di perangkat ini (`scope: 'local'`).

## Deploy ke GitHub Pages (https://ojanhnn.github.io/BirthdayWish/)
1. **Supabase**: jalankan `supabase/migrations/0001` sampai `0005` berurutan di SQL Editor.
2. **Supabase > Authentication > URL Configuration**:
   - Site URL: `https://ojanhnn.github.io/BirthdayWish/`
   - Redirect URLs: `https://ojanhnn.github.io/BirthdayWish/login` dan `http://localhost:5173/BirthdayWish/login`
3. **Jadikan admin pertama** (sekali, SQL Editor): `update public.profiles set role = 'admin' where email = 'email-kamu@contoh.com';`
4. **Isi data pembayaran**: ubah baris `payment_info` di `app_settings` (`configured: true`, rekening, dan `qris_image`).
5. **GitHub > Settings > Secrets and variables > Actions > New repository secret**:
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (anon/publishable key saja, JANGAN service_role).
6. **GitHub > Settings > Pages > Source: GitHub Actions**.
7. `git push origin main`. Workflow `.github/workflows/deploy.yml` menjalankan test, build, menyalin `index.html` ke `404.html` (fallback SPA agar `/b/slug` bisa dibuka langsung dan refresh tidak 404), lalu deploy.

Catatan: build produksi sengaja **gagal** bila dua secret di atas kosong, dan mode demo localStorage hanya aktif di `npm run dev` tanpa `.env`.
