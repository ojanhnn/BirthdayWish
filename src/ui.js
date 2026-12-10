import { supabaseConfigured } from './config/supabase.js';
import { appUrl } from './paths.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
export const idr = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
export const fdate = (ts) => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const STATUS = {
  awaiting_payment: ['Menunggu pembayaran', 'warn'],
  pending_verification: ['Menunggu verifikasi', 'info'],
  active: ['Aktif', 'ok'],
  rejected: ['Pembayaran ditolak', 'err'],
};
export const badge = (s) => `<span class="badge badge-${STATUS[s]?.[1] || 'info'}">${STATUS[s]?.[0] || s}</span>`;

export function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`; el.textContent = msg; el.setAttribute('role', 'status');
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}

export function openModal(html) {
  const d = document.createElement('dialog');
  d.className = 'modal';
  d.innerHTML = `<button class="modal-x" aria-label="Tutup">×</button>${html}`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.modal-x')) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d); d.showModal();
}

export function compressImage(file, max = 900, q = 0.72) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Gagal membaca file.'));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', q));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

export function navbar(user, path) {
  const on = (p) => (path === p || (p !== '/' && path.startsWith(p)) ? ' aria-current="page"' : '');
  return `<header class="nav"><div class="container nav-in">
    <a class="logo" href="${appUrl('/')}">Birthday<span>Wish</span></a>
    <button class="nav-toggle" aria-label="Buka menu"><span></span><span></span></button>
    <nav class="nav-links">
      <a href="${appUrl('/templates')}"${on('/templates')}>Template</a>
      <a 	href="${appUrl('/#cara-kerja')}">Cara kerja</a>
      ${user ? `<a href="${appUrl('/dashboard')}"${on('/dashboard')}>Dashboard</a><a href="${appUrl('/profile')}"${on('/profile')}>Profil</a>${user.role === 'admin' ? `<a href="${appUrl('/admin')}"${on('/admin')}>Admin</a>` : ''}
        <button class="btn btn-ghost btn-sm" data-logout>Keluar</button>`
        : `<a href="${appUrl('/login')}"${on('/login')}>Masuk</a><a class="btn btn-primary btn-sm" href="${appUrl('/register')}">Daftar</a>`}
    </nav></div></header>`;
}

export const footer = () => `<footer class="footer"><div class="container foot-in">
  <a class="logo" href="${appUrl('/')}">Birthday<span>Wish</span></a>
  <p>Website ucapan ulang tahun custom untuk orang yang paling berarti.</p>
  ${supabaseConfigured ? '' : '<p class="muted small">Versi demo: data tersimpan di browser ini. Backend Supabase belum terhubung.</p>'}
</div></footer>`;

export const notFoundView = (msg = 'Halaman yang kamu cari tidak ada atau sudah dipindahkan.') => ({
  title: 'Tidak ditemukan',
  html: `<section class="container center narrow section"><h1>Halaman tidak ditemukan</h1><p class="lead">${esc(msg)}</p><a class="btn btn-primary" href="${appUrl('/')}">Kembali ke beranda</a></section>`,
});

export const errorView = () => ({
  title: 'Terjadi kesalahan',
  html: `<section class="container center narrow section"><h1>Terjadi kesalahan</h1><p class="lead">Halaman gagal dimuat. Periksa koneksi internetmu lalu coba lagi.</p><a class="btn btn-primary" href="">Muat ulang</a></section>`,
});
