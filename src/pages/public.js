import { getBySlug, isRemote } from '../store.js';
import { sampleData } from '../templates.js';
import { renderBirthday, initBirthday } from '../birthday.js';
import { esc, notFoundView } from '../ui.js';
import { appUrl } from '../paths.js'

export async function publicPage({ params, user }) {
  let o = await getBySlug(params[0], user);
  // Contoh publik di beranda ("Lihat contoh nyata") tidak butuh baris database.
  if (!o && params[0] === 'contoh') o = { slug: 'contoh', userId: 'system', status: 'active', data: sampleData('elegant-cream') };
  if (!o) return { ...notFoundView(isRemote ? 'Website ucapan ini tidak ditemukan atau belum diterbitkan.' : 'Website ucapan ini tidak ditemukan. Di versi demo, tautan hanya terbuka di browser tempat ia dibuat.'), shell: false };
  const owner = user && (user.role === 'admin' || user.id === o.userId);
  if (o.status !== 'active' && !owner) return { shell: false, title: 'Belum aktif', html: `<section class="container center narrow section"><h1>Website belum aktif</h1><p class="lead">Ucapan ini akan terbuka setelah pembayaran diverifikasi.</p><a class="btn btn-primary" href="${appUrl('/')}">Ke BirthdayWish</a></section>` };
  return {
    shell: false, title: `Untuk ${o.data.recipient}`,
    html: (o.status !== 'active' ? `<div class="bd-banner">Pratinjau pemilik. Website belum aktif untuk publik. <a href="${appUrl('/dashboard')}">Ke dashboard</a></div>` : '') + renderBirthday(o.data),
    mount: (el) => initBirthday(el),
  };
}
