
import { getOrder, submitPayment, getPaymentInfo, isRemote } from '../store.js';
import { getTemplate } from '../templates.js';
import { compressImage, idr, esc, badge, toast, notFoundView } from '../ui.js';
import { navigate } from '../router.js';
import { requireAuth } from '../guards.js';
import { appUrl } from '../paths.js';

export async function checkoutPage(ctx) {
  const g = requireAuth(ctx);
  if (g) return g;

  const { params, user } = ctx;
  const o = await getOrder(params[0]);
  const PAYMENT = await getPaymentInfo();

  if (!o || (o.userId !== user.id && user.role !== 'admin')) {
    return notFoundView('Pesanan tidak ditemukan.');
  }

  const t = getTemplate(o.data.template);
  const payable = o.status === 'awaiting_payment' || o.status === 'rejected';
  const copy = (v) => `<button class="btn btn-link btn-sm" data-copy="${esc(v)}">Salin</button>`;

  const summary = `<aside class="card side"><h2 class="h3">Ringkasan</h2>
    <dl class="kv">
      <dt>Kode</dt><dd>${esc(o.code)}</dd>
      <dt>Untuk</dt><dd>${esc(o.data.recipient)}</dd>
      <dt>Template</dt><dd>${esc(t.name)}</dd>
      <dt>Harga</dt><dd>${idr(o.price)}</dd>
      <dt>Kode unik</dt><dd>${esc(String(o.uniqueCode))}</dd>
    </dl>
    <p class="total"><span>Total transfer</span><b>${idr(o.total)}</b></p>
    <p class="small muted">Transfer sesuai harga template.</p>
  </aside>`;

  if (!payable) {
    return {
      title: 'Checkout',
      html: `<section class="container section two-col"><div class="card"><h1 class="h2">Status pesanan</h1>
        <p>${badge(o.status)}</p>
        <p class="muted">${o.status === 'active' ? 'Websitemu sudah aktif.' : 'Bukti pembayaran diterima. Admin akan memverifikasinya.'}</p>
        <div class="row">
          <a class="btn btn-primary" href="${appUrl('/b/' + o.slug)}">${o.status === 'active' ? 'Buka website' : 'Pratinjau'}</a>
          <a class="btn btn-ghost" href="${appUrl('/dashboard')}">Ke dashboard</a>
        </div>
      </div>${summary}</section>`
    };
  }

  return {
    title: 'Pembayaran',
    html: `<section class="container section two-col"><div class="card stack-lg">
      <div>
        <h1 class="h2">Pembayaran</h1>
        ${o.status === 'rejected' ? `<p class="error">Pembayaran sebelumnya ditolak${o.rejectReason ? ': ' + esc(o.rejectReason) : ''}. Kirim ulang bukti bayar.</p>` : ''}
      </div>

      ${PAYMENT.configured ? '' : `<div class="note"><b>Data pembayaran belum dikonfigurasi.</b> Isi rekening dan gambar QRIS di <code>src/config.js</code>. Yang tampil di bawah hanyalah placeholder.</div>`}

      <div class="seg" id="methods">
        <button class="on" data-m="transfer">Transfer bank</button>
        <button data-m="qris">QRIS</button>
      </div>

      <div id="m-transfer">
        ${PAYMENT.banks.map((b) => `<div class="bank">
          <div><small class="muted">${esc(b.bank)}</small><b class="mono">${esc(b.number)}</b><span class="small">a.n. ${esc(b.holder)}</span></div>
          ${copy(b.number)}
        </div>`).join('')}
        <div class="bank">
          <div><small class="muted">Nominal pembayaran</small><b>${idr(o.total)}</b></div>
          ${copy(String(o.total))}
        </div>
      </div>

      <div id="m-qris" hidden>
        ${PAYMENT.qrisImage ? `<img class="qris" src="${esc(PAYMENT.qrisImage)}" alt="Kode QRIS">`
          : `<div class="qris qris-empty">Gambar QRIS belum diatur.<br><span class="small">Isi <code>qrisImage</code> di src/config.js</span></div>`}
        <p class="small muted center">Pindai dengan aplikasi bank atau e-wallet, lalu bayar ${idr(o.total)}.</p>
      </div>

      <div class="field">
        <span>Bukti pembayaran (disarankan)</span>
        <label class="drop">
          <input type="file" id="proof" accept="image/*" hidden>
          <b id="pname">Pilih gambar bukti</b>
          <span class="muted small">Tangkapan layar atau foto struk</span>
        </label>
      </div>

      <button class="btn btn-primary block" id="paid">Saya sudah bayar</button>
      ${isRemote ? '' : '<p class="small muted center">Belum terhubung ke backend: bukti disimpan di browser ini dan diverifikasi manual di dashboard admin demo.</p>'}
    </div>${summary}</section>`,

    mount(el) {
      let method = 'transfer';
      let proof = null;

      el.querySelector('#methods').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;

        method = b.dataset.m;
        el.querySelectorAll('#methods button').forEach((x) => x.classList.toggle('on', x === b));
        el.querySelector('#m-transfer').hidden = method !== 'transfer';
        el.querySelector('#m-qris').hidden = method !== 'qris';
      });

      el.addEventListener('click', async (e) => {
        const c = e.target.closest('[data-copy]');
        if (c) {
          await navigator.clipboard?.writeText(c.dataset.copy);
          toast('Disalin');
        }
      });

      el.querySelector('#proof').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;

        try {
          proof = await compressImage(f, 1000, 0.7);
          el.querySelector('#pname').textContent = f.name;
        } catch (ex) {
          toast(ex.message, 'err');
        }
      });

      const paid = el.querySelector('#paid');

      paid.addEventListener('click', async () => {
        if (!proof && !confirm('Belum ada bukti pembayaran. Tetap lanjutkan?')) return;

        paid.disabled = true;

        try {
          await submitPayment(o, { method, proof });
          toast('Terkirim. Menunggu verifikasi admin.');
          navigate('/dashboard');
        } catch (ex) {
          toast(ex.message, 'err');
          paid.disabled = false;
        }
      });
    },
  };
}
