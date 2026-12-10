import { myOrders, deleteOrder } from '../store.js';
import { getTemplate } from '../templates.js';
import { badge, idr, fdate, esc, toast } from '../ui.js';
import { navigate } from '../router.js';
import { requireAuth } from '../guards.js';
import { appUrl } from '../paths.js'

export async function dashboardPage(ctx) {
  const g = requireAuth(ctx); if (g) return g;
  const { user } = ctx;
  const orders = await myOrders(user.id);
  const count = (s) => orders.filter((o) => o.status === s).length;
  const actions = (o) => {
    const view = `<a class="btn btn-ghost btn-sm" href="${appUrl('/b/' + o.slug)}">${o.status === 'active' ? 'Buka website' : 'Pratinjau'}</a>`;
    if (o.status === 'awaiting_payment' || o.status === 'rejected')
      return `<a class="btn btn-primary btn-sm" href="${appUrl('/checkout/' + o.id)}">Bayar</a>${view}<button class="btn btn-link btn-sm" data-del="${o.id}">Hapus</button>`;
    return view + (o.status === 'active' ? `<button class="btn btn-link btn-sm" data-copy="${location.origin}${appUrl('/b/' + o.slug)}">Salin tautan</button>` : '');
  };
  return {
    title: 'Dashboard',
    html: `<section class="container section">
      <div class="between wrap"><div><h1 class="h2">Halo, ${esc(user.name.split(' ')[0])}</h1><p class="muted">Pesanan website ucapanmu ada di sini.</p></div>
        <a class="btn btn-primary" href="${appUrl('/create')}">Buat website baru</a></div>
      <div class="stats">
        <div class="stat"><b>${orders.length}</b><span>Total pesanan</span></div>
        <div class="stat"><b>${count('awaiting_payment') + count('rejected')}</b><span>Perlu dibayar</span></div>
        <div class="stat"><b>${count('pending_verification')}</b><span>Diverifikasi</span></div>
        <div class="stat"><b>${count('active')}</b><span>Website aktif</span></div></div>
      ${orders.length ? `<div class="list">${orders.map((o) => `<article class="card order">
        <div><h3>Untuk ${esc(o.data.recipient)}</h3>
          <p class="muted small">${o.code} · ${esc(getTemplate(o.data.template).name)} · ${fdate(o.createdAt)} · ${idr(o.total)}</p>
          ${o.status === 'rejected' && o.rejectReason ? `<p class="error small">Alasan: ${esc(o.rejectReason)}</p>` : ''}</div>
        <div class="order-r">${badge(o.status)}<div class="row">${actions(o)}</div></div></article>`).join('')}</div>`
        : `<div class="card empty"><h3>Belum ada pesanan</h3><p class="muted">Pilih template dan tulis ucapan pertamamu.</p><a class="btn btn-primary" href="${appUrl('/create')}">Mulai membuat</a></div>`}
    </section>`,
    mount(el) {
      el.addEventListener('click', async (e) => {
        const d = e.target.closest('[data-del]');
        if (d && confirm('Hapus pesanan ini? Tindakan tidak bisa dibatalkan.')) {
          d.disabled = true;
          try { await deleteOrder(d.dataset.del); toast('Pesanan dihapus'); navigate('/dashboard'); }
          catch (ex) { toast(ex.message, 'err'); d.disabled = false; }
        }
        const c = e.target.closest('[data-copy]');
        if (c) { await navigator.clipboard?.writeText(c.dataset.copy); toast('Tautan disalin'); }
      });
    },
  };
}
