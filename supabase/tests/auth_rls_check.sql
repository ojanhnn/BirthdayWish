-- Cek manual Tahap 3 (jalankan di SQL Editor setelah ada 2 akun: A dan B). Ganti UUID di bawah.
-- 1) Pelanggan A hanya melihat profilnya sendiri:
--    begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"<UUID_A>","role":"authenticated"}', true);
--    select id from public.profiles;                                    -- hanya 1 baris (A)
--    update public.profiles set role = 'admin' where id = '<UUID_A>';   -- harus: permission denied for column role
--    update public.profiles set full_name = 'X' where id = '<UUID_B>';  -- 0 baris terubah (RLS)
--    rollback;
-- 2) Semua akun non-admin harus berperan 'customer':
select role, count(*) from public.profiles group by role;
-- 3) Setiap akun Auth punya profil (hasil harus 0 baris):
select u.id from auth.users u left join public.profiles p on p.id = u.id where p.id is null;
