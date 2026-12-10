-- BirthdayWish: data awal. Aman dijalankan ulang (tidak menimpa perubahan admin).
insert into public.templates (slug, name, tagline, description, eyebrow, colors, price_idr, sort_order) values
  ('elegant-cream', 'Elegant Cream', 'Hangat dan klasik',
   'Krim hangat dengan tipografi serif yang tenang. Cocok untuk keluarga dan sahabat.',
   'Dengan segenap hati', array['#f7f0e3', '#b98a6a', '#3a3330'], 99000, 1),
  ('soft-romance', 'Soft Romance', 'Lembut dan puitis',
   'Dusty rose dengan kelopak yang jatuh perlahan. Untuk pasangan dan orang tersayang.',
   'Untuk kamu yang kusayang', array['#f7e6e4', '#c9868c', '#4a3236'], 129000, 2),
  ('modern-black', 'Modern Black', 'Tegas dan berkelas',
   'Latar charcoal dengan aksen emas pucat. Kesan sinematik dan percaya diri.',
   'Satu tahun lebih hebat', array['#141414', '#d9b98a', '#f4efe8'], 129000, 3),
  ('minimal-sage', 'Minimal Sage', 'Tenang dan lapang',
   'Hijau sage yang menenangkan dengan ruang kosong yang lega dan foto berbingkai lengkung.',
   'Selamat bertambah usia', array['#eef0e6', '#7d8f6f', '#2f3a2f'], 99000, 4)
on conflict (slug) do nothing;

insert into public.app_settings (key, value, description, visibility) values
  ('payment_info',
   '{"configured": false, "banks": [{"bank": "BANK (isi)", "number": "0000000000", "holder": "Nama Pemilik Rekening"}], "qris_image": ""}'::jsonb,
   'Rekening dan gambar QRIS untuk checkout. Ubah sebelum dipakai (configured: true).', 'authenticated')
on conflict (key) do nothing;
