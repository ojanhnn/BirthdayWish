import { esc, nl2br } from './ui.js';
import { getTemplate } from './templates.js';
import * as music from './music.js';
import { appUrl } from './paths.js';

// Render halaman ucapan. opts.framed: di dalam bingkai preview. opts.static: tanpa animasi scroll/tombol musik.
export function renderBirthday(d, { framed = false, static: isStatic = false } = {}) {
  const t = getTemplate(d.template);
  const extras = (d.extras || []).filter((x) => x.trim());
  const photos = d.photos || [];
  return `<div class="bd t-${t.id}${framed ? ' bd--framed' : ''}${isStatic ? ' bd--static' : ''}">
    <div class="bd-deco" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <section class="bd-hero">
      <p class="bd-eyebrow">${esc(t.eyebrow)}</p>
      <h1>Selamat Ulang Tahun,<br><em>${esc(d.recipient)}</em></h1>
      <p class="bd-sub">Ucapan khusus dari ${esc(d.sender)}</p>
      <span class="bd-scroll">Gulir ke bawah</span>
    </section>
    <section class="bd-msg reveal"><div class="bd-card">
      <p class="bd-main">${nl2br(d.message)}</p><p class="bd-sign">${esc(d.sender)}</p></div></section>
    ${extras.length ? `<section class="bd-extras"><div class="bd-extras-grid">${extras.map((x, i) =>
      `<blockquote class="reveal" style="transition-delay:${i * 90}ms">${nl2br(x)}</blockquote>`).join('')}</div></section>` : ''}
    ${photos.length ? `<section class="bd-gallery"><h2 class="reveal">Potongan kenangan</h2><div class="bd-grid">${photos.map((p, i) =>
      `<figure class="reveal" style="transition-delay:${(i % 3) * 90}ms"><img src="${esc(p)}" alt="Foto kenangan ${i + 1}" loading="lazy"></figure>`).join('')}</div></section>` : ''}
    <section class="bd-end reveal"><h2>Semoga harimu indah dan tahunmu lebih baik.</h2>
      <p class="bd-credit">Dibuat dengan <a href="${appUrl('/')}">BirthdayWish</a></p></section>
    ${!isStatic && d.music && d.music !== 'none' ? `<button class="bd-music" data-music="${esc(d.music)}">Putar musik</button>` : ''}
  </div>`;
}

export function initBirthday(root) {
  const bd = root.querySelector('.bd');
  if (!bd) return;
  if (!bd.classList.contains('bd--static')) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    bd.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  }
  const btn = bd.querySelector('.bd-music');
  btn?.addEventListener('click', () => {
    if (music.isPlaying()) { music.stop(); btn.textContent = 'Putar musik'; }
    else if (music.play(btn.dataset.music)) btn.textContent = 'Jeda musik';
  });
}
