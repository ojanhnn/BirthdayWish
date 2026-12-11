// BELUM DIKONFIGURASI: isi data pembayaran asli sebelum dipakai.
export const PAYMENT = {
  configured: false,
  banks: [{ bank: 'BANK (isi)', number: '0000000000', holder: 'Nama Pemilik Rekening' }],
  qrisImage: '/BirthdayWish/qris.jpeg', // path/URL gambar QRIS merchant, mis. '/qris.png'
};

// Sisa pekerjaan setelah tahap 2 (database, auth, storage, RLS sudah tersedia):
export const BACKEND_TODO = [
  'Checkout: validasi nominal otomatis atau payment gateway',
  'Dashboard admin: kelola template, pengaturan, dan unpublish',
  'Edit konten website setelah dibuat',
  'Lupa kata sandi (reset lewat email)',
  'Pembersihan file yatim di Storage (job terjadwal)',
];
