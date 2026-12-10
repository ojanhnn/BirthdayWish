import { createOrder } from '../store.js';
import { TEMPLATES, getTemplate } from '../templates.js';
import { MUSIC, play, stop } from '../music.js';
import { renderBirthday, initBirthday } from '../birthday.js';
import { isRemote } from '../store.js';
import { compressImage, idr, esc, toast } from '../ui.js';
import { navigate } from '../router.js';
import { requireAuth } from '../guards.js';

const MAX_PHOTOS = 6, MAX_EXTRAS = 5;

export function createPage(ctx) {
  const g = requireAuth(ctx); if (g) return g;
  const { user, query } = ctx;
  const s = {
    recipient: '', sender: user.name, message: '', extras: [''], photos: [], music: 'happy',
    template: getTemplate(query.get('template')).id,
  };
  return {
    title: 'Buat website',
    html: `<section class="container section"><div class="head left"><h1 class="h2">Buat website ucapan</h1>
      <p class="muted">Pratinjau di sebelah kanan berubah langsung saat kamu mengetik.</p></div>
      <div class="create-layout">
        <form class="form stack-lg" id="cf" novalidate>
          <fieldset class="card"><legend>Template</legend><div class="choice-grid" id="tpls">${TEMPLATES.map((t) => `
            <label class="choice"><input type="radio" name="template" value="${t.id}"${t.id === s.template ? ' checked' : ''}>
              <span class="sw" style="background:linear-gradient(135deg,${t.colors[0]} 50%,${t.colors[1]} 50%)"></span>
              <span><b>${esc(t.name)}</b><small>${idr(t.price)}</small></span></label>`).join('')}</div></fieldset>
          <fieldset class="card"><legend>Penerima dan pengirim</legend>
            <label class="field"><span>Nama penerima</span><input name="recipient" maxlength="40" placeholder="mis. Maya" required></label>
            <label class="field"><span>Nama pengirim</span><input name="sender" maxlength="40" value="${esc(s.sender)}" required></label></fieldset>
          <fieldset class="card"><legend>Pesan</legend>
            <label class="field"><span>Pesan ulang tahun</span><textarea name="message" rows="5" maxlength="900" placeholder="Tulis ucapan utamamu di sini" required></textarea></label>
            <div class="field"><span>Pesan tambahan (opsional, maks. ${MAX_EXTRAS})</span><div id="extras" class="stack"></div>
              <button type="button" class="btn btn-ghost btn-sm" id="add-extra">Tambah pesan</button></div></fieldset>
          <fieldset class="card"><legend>Foto (maks. ${MAX_PHOTOS})</legend>
            <label class="drop"><input type="file" id="photos" accept="image/*" multiple hidden><b>Pilih foto</b><span class="muted small">${isRemote ? 'Ukuran otomatis dikecilkan sebelum diunggah' : 'Ukuran otomatis dikecilkan agar muat di penyimpanan browser'}</span></label>
            <div class="thumbs" id="thumbs"></div></fieldset>
          <fieldset class="card"><legend>Musik</legend><div class="choice-grid">${MUSIC.map((m) => `
            <label class="choice"><input type="radio" name="music" value="${m.id}"${m.id === s.music ? ' checked' : ''}>
              <span><b>${m.name}</b><small>${m.desc}</small></span>
              ${m.id !== 'none' ? `<button type="button" class="btn btn-link btn-sm" data-sample="${m.id}">Dengar</button>` : ''}</label>`).join('')}</div></fieldset>
          <p class="error" role="alert" hidden></p>
          <button class="btn btn-primary block" type="submit">Lanjut ke pembayaran</button>
        </form>
        <aside class="sticky-pv"><div class="frame" id="pv"></div></aside>
      </div></section>`,
    mount(el) {
      const form = el.querySelector('#cf'), pv = el.querySelector('#pv'), extrasEl = el.querySelector('#extras');
      const thumbs = el.querySelector('#thumbs'), err = el.querySelector('.error');

      const preview = () => {
        const top = pv.scrollTop;
        pv.innerHTML = renderBirthday({ ...s, recipient: s.recipient || 'Nama Penerima', sender: s.sender || 'Pengirim',
          message: s.message || 'Pesan ulang tahunmu akan tampil di sini.' }, { framed: true, static: true });
        pv.scrollTop = top;
      };
      const drawExtras = () => {
        extrasEl.innerHTML = s.extras.map((x, i) => `<div class="inline"><input class="extra" data-i="${i}" maxlength="160" value="${esc(x)}" placeholder="Pesan singkat ${i + 1}">
          ${s.extras.length > 1 ? `<button type="button" class="btn btn-link btn-sm" data-rx="${i}" aria-label="Hapus pesan ${i + 1}">Hapus</button>` : ''}</div>`).join('');
        el.querySelector('#add-extra').hidden = s.extras.length >= MAX_EXTRAS;
      };
      const drawThumbs = () => {
        thumbs.innerHTML = s.photos.map((p, i) => `<div class="thumb"><img src="${p}" alt="Foto ${i + 1}"><button type="button" data-rp="${i}" aria-label="Hapus foto ${i + 1}">×</button></div>`).join('');
      };

      form.addEventListener('input', (e) => {
        const t = e.target;
        if (t.classList.contains('extra')) s.extras[+t.dataset.i] = t.value;
        else if (t.name in s && t.type !== 'file') s[t.name] = t.value;
        preview();
      });
      form.addEventListener('click', (e) => {
        const rx = e.target.closest('[data-rx]'), rp = e.target.closest('[data-rp]'), sm = e.target.closest('[data-sample]');
        if (e.target.closest('#add-extra')) { s.extras.push(''); drawExtras(); }
        if (rx) { s.extras.splice(+rx.dataset.rx, 1); drawExtras(); preview(); }
        if (rp) { s.photos.splice(+rp.dataset.rp, 1); drawThumbs(); preview(); }
        if (sm) { e.preventDefault(); play(sm.dataset.sample); toast('Memutar contoh musik'); }
      });
      el.querySelector('#photos').addEventListener('change', async (e) => {
        const files = [...e.target.files].slice(0, MAX_PHOTOS - s.photos.length);
        if (e.target.files.length > files.length) toast(`Maksimal ${MAX_PHOTOS} foto`, 'warn');
        for (const f of files) {
          try { s.photos.push(await compressImage(f)); } catch (ex) { toast(ex.message, 'err'); }
        }
        e.target.value = ''; drawThumbs(); preview();
      });
      const submitBtn = form.querySelector('button[type="submit"]');
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); stop();
        err.hidden = true; submitBtn.disabled = true;
        try {
          if (!s.recipient.trim() || !s.sender.trim() || !s.message.trim()) throw new Error('Isi nama penerima, nama pengirim, dan pesan ulang tahun.');
          const o = await createOrder(user.id, { ...s, extras: s.extras.filter((x) => x.trim()) });
          toast('Pesanan dibuat. Lanjutkan pembayaran.');
          navigate('/checkout/' + o.id);
        } catch (ex) { err.textContent = ex.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); submitBtn.disabled = false; }
      });
      drawExtras(); drawThumbs(); preview();
    },
  };
}
