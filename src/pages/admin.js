import { allOrders, allUsers, reviewPayment, proofSrc, isRemote } from '../store.js';
import { getTemplate } from '../templates.js';
import { STATUS, badge, idr, fdate, esc, toast, openModal } from '../ui.js';
import { navigate } from '../router.js';
import { requireAuth } from '../guards.js';
import { appUrl } from '../paths.js'

export async function adminPage(ctx) {
  const g = requireAuth(ctx, { role: 'admin' }); if (g) return g;
  const { query } = ctx;
  const f = query.get('f') || 'all';
  const [orders, users] = await Promise.all([allOrders(), allUsers()]);
  const all = orders.filter((o) => o.userId !== 'system').sort((a, b) => b.createdAt - a.createdAt);
  const rows = f === 'all' ? all : all.filter((o) => o.status === f);
  const names = Object.fromEntries(users.map((u) => [u.id, u]));
  const n = (s) => all.filter((o) => o.status === s).length;
  const revenue = all.filter((o) => o.status === 'active').reduce((a, o) => a + o.total, 0);
  return {
    title: 'Admin',
    html: `<section class="container section"><h1 class="h2">Dashboard admin</h1>
      <p class="muted">Verifikasi pembayaran manual.${isRemote ? '' : ' Data demo dari localStorage browser ini, bukan dari server.'}</p>
      <div class="stats"><div class="stat"><b>${all.length}</b><span>Total pesanan</span></div>
        <div class="stat"><b>${n('pending_verification')}</b><span>Perlu verifikasi</span></div>
        <div class="stat"><b>${n('active')}</b><span>Aktif</span></div>
        <div class="stat"><b>${idr(revenue)}</b><span>Pendapatan terverifikasi</span></div></div>
      <div class="seg wrapseg">${[['all', 'Semua'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])].map(([k, l]) =>
        `<a class="${f === k ? 'on' : ''}" href="${appUrl('/admin' + (k === 'all' ? '' : '?f=' + k))}">${l}</a>`).join('')}</div>
      ${rows.length ? `<div class="table-wrap card"><table><thead><tr><th>Kode</th><th>Pelanggan</th><th>Penerima</th><th>Template</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        ${rows.map((o) => `<tr><td><b>${o.code}</b><br><span class="small muted">${fdate(o.createdAt)}</span></td>
          <td>${esc(names[o.userId]?.name || '-')}<br><span class="small muted">${esc(names[o.userId]?.email || '')}</span></td>
          <td>${esc(o.data.recipient)}</td><td>${esc(getTemplate(o.data.template).name)}</td>
          <td>${idr(o.total)}<br><span class="small muted">${o.paymentMethod ? o.paymentMethod.toUpperCase() : '-'}</span></td><td>${badge(o.status)}</td>
          <td><div class="row">${o.proof ? `<button class="btn btn-ghost btn-sm" data-act="proof" data-id="${o.id}">Bukti</button>` : ''}
            ${o.status === 'pending_verification' ? `<button class="btn btn-primary btn-sm" data-act="verify" data-id="${o.id}">Verifikasi</button><button class="btn btn-ghost btn-sm" data-act="reject" data-id="${o.id}">Tolak</button>` : ''}
            <a class="btn btn-link btn-sm" href="${import.meta.env.BASE_URL}b/${o.slug}">Buka</a></div></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="card empty"><h3>Tidak ada pesanan</h3><p class="muted">Pesanan dari pelanggan akan muncul di sini.</p></div>`}
    </section>`,
    mount(el) {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const o = all.find((x) => x.id === b.dataset.id);
        b.disabled = true;
        try {
          if (b.dataset.act === 'proof') {
            const src = await proofSrc(o);
            return openModal(`<h3>Bukti ${o.code}</h3><img class="proof" src="${esc(src)}" alt="Bukti pembayaran"><p class="muted small">Total seharusnya ${idr(o.total)}</p>`);
          }
          if (b.dataset.act === 'verify') { await reviewPayment(o, true); toast('Pembayaran diverifikasi. Website aktif.'); }
          if (b.dataset.act === 'reject') {
            const reason = prompt('Alasan penolakan (akan terlihat oleh pelanggan):', 'Nominal tidak sesuai');
            if (reason === null) return;
            await reviewPayment(o, false, reason); toast('Pembayaran ditolak', 'warn');
          }
          navigate(location.pathname + location.search);
        } catch (ex) { toast(ex.message, 'err'); }
        finally { b.disabled = false; }
      });
    },
  };
}
