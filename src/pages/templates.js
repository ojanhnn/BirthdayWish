import { TEMPLATES, sampleData } from '../templates.js';
import { renderBirthday, initBirthday } from '../birthday.js';
import { idr, esc, notFoundView } from '../ui.js';
import { appUrl } from '../paths.js'

export const tplCard = (t) => `<article class="tpl">
  <a class="tpl-thumb" href="${appUrl('/templates/' + t.id)}" style="--c1:${t.colors[0]};--c2:${t.colors[1]};--c3:${t.colors[2]}" aria-label="Preview ${esc(t.name)}">
    <span class="tpl-mini"><small>${esc(t.eyebrow)}</small><b>Selamat Ulang Tahun</b><i></i></span>
  </a>
  <div class="tpl-body"><div class="between"><h3>${esc(t.name)}</h3><strong>${idr(t.price)}</strong></div>
    <p class="muted">${esc(t.desc)}</p>
    <div class="row"><a class="btn btn-ghost btn-sm" href="${appUrl('/templates/' + t.id)}">Preview</a>
    <a class="btn btn-primary btn-sm" href="${appUrl('/create?template=' + t.id)}">Pilih template</a></div></div></article>`;

export const catalogPage = () => ({
  title: 'Template',
  html: `<section class="container section"><div class="head"><h1>Pilih suasana untuk ucapanmu</h1>
    <p class="lead">Empat template, semuanya responsif dan bisa dilengkapi foto serta musik. Klik preview untuk mencobanya.</p></div>
    <div class="grid-2">${TEMPLATES.map(tplCard).join('')}</div></section>`,
});

export function templatePreviewPage({ params }) {
  const t = TEMPLATES.find((x) => x.id === params[0]);
  if (!t) return notFoundView('Template tidak ditemukan.');
  return {
    title: t.name,
    html: `<section class="container section preview-layout">
      <div><div class="seg" role="group" aria-label="Ukuran tampilan"><button class="on" data-w="d">Desktop</button><button data-w="m">Ponsel</button></div>
        <div class="frame" id="pv">${renderBirthday(sampleData(t.id), { framed: true })}</div></div>
      <aside class="card side"><h1 class="h2">${esc(t.name)}</h1><p class="muted">${esc(t.tag)}</p><p>${esc(t.desc)}</p>
        <p class="price">${idr(t.price)} <span class="muted small">sekali bayar</span></p>
        <a class="btn btn-primary block" href="${appUrl('/create?template=' + t.id)}">Pakai template ini</a>
        <hr><p class="small muted">Template lain</p>
        <div class="stack">${TEMPLATES.filter((x) => x.id !== t.id).map((x) => `<a class="link" href="${appUrl('/templates/' + x.id)}">${esc(x.name)}</a>`).join('')}</div>
      </aside></section>`,
    mount(el) {
      const pv = el.querySelector('#pv');
      initBirthday(pv);
      el.querySelector('.seg').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        el.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
        pv.classList.toggle('frame--m', b.dataset.w === 'm');
      });
    },
  };
}
