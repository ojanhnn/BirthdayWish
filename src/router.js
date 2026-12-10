import { currentUser } from './store.js';
import { navbar, footer, notFoundView, errorView } from './ui.js';
import { stop } from './music.js';

const routes = [];
export const add = (pattern, handler) => routes.push([new RegExp('^' + pattern.replace(/:[^/]+/g, '([^/]+)') + '/?$'), handler]);

export function navigate(to) {
  if (to !== location.pathname + location.search + location.hash) history.pushState(null, '', to);
  render();
}

let renderedUser; // id pengguna pada render terakhir
let token = 0; // hanya render terbaru yang boleh menulis ke DOM (navigasi cepat / respons lambat)

export async function render() {
  stop();
  const mine = ++token;
  let user = null;
  try { user = await currentUser(); } catch (e) { console.error(e); }
  renderedUser = user?.id ?? null;
  const path = location.pathname;
  let res = null;
  for (const [re, handler] of routes) {
    const m = path.match(re);
    if (m) {
      try { res = await handler({ params: m.slice(1).map(decodeURIComponent), query: new URLSearchParams(location.search), user }); }
      catch (e) { console.error(e); res = errorView(); }
      break;
    }
  }
  if (mine !== token) return;
  res ??= notFoundView();
  if (res.redirect) { history.replaceState(null, '', res.redirect); return render(); }

  document.title = res.title ? `${res.title} | BirthdayWish` : 'BirthdayWish: Website Ucapan Ulang Tahun Custom';
  const app = document.getElementById('app');
  app.innerHTML = res.shell === false
    ? `<div id="view">${res.html}</div>`
    : `${navbar(user, path)}<main id="view">${res.html}</main>${footer()}`;
  res.mount?.(app.querySelector('#view'));

  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  target ? target.scrollIntoView() : window.scrollTo({ top: 0, behavior: 'instant' });
}

// Render ulang hanya bila identitas pengguna berubah (login/logout di tab lain, sesi habis), agar form yang sedang diisi tidak terhapus.
export async function syncAuth() {
  const u = await currentUser().catch(() => null);
  if ((u?.id ?? null) !== renderedUser) render();
}
