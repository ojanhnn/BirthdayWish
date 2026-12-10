import { appUrl, stripBase } from './paths.js';
import { currentUser } from './store.js';
import { navbar, footer, notFoundView, errorView } from './ui.js';
import { stop } from './music.js';

const routes = [];

export function navigate(to) {
  const target = appUrl(to);

  if (target !== location.pathname + location.search + location.hash) {
    history.pushState(null, '', target);
  }

  render();
}

export const add = (pattern, handler) =>
  routes.push([
    new RegExp('^' + pattern.replace(/:[^/]+/g, '([^/]+)') + '/?$'),
    handler,
  ]);



let renderedUser;
let token = 0;

export async function render() {
  stop();

  const mine = ++token;
  let user = null;

  try {
    user = await currentUser();
  } catch (e) {
    console.error(e);
  }

  renderedUser = user?.id ?? null;

  // Hilangkan prefix GitHub Pages sebelum mencocokkan rute.
  const path = stripBase(location.pathname);

  let res = null;

  for (const [re, handler] of routes) {
    const m = path.match(re);

    if (m) {
      try {
        res = await handler({
          params: m.slice(1).map(decodeURIComponent),
          query: new URLSearchParams(location.search),
          user,
        });
      } catch (e) {
        console.error(e);
        res = errorView();
      }
      break;
    }
  }

  if (mine !== token) return;

  res ??= notFoundView();

  if (res.redirect) {
    history.replaceState(null, '', appUrl(res.redirect));
    return render();
  }

  document.title = res.title
    ? `${res.title} | BirthdayWish`
    : 'BirthdayWish: Website Ucapan Ulang Tahun Custom';

  const app = document.getElementById('app');

  app.innerHTML = res.shell === false
    ? `<div id="view">${res.html}</div>`
    : `${navbar(user, path)}<main id="view">${res.html}</main>${footer()}`;

  res.mount?.(app.querySelector('#view'));

  const target = location.hash &&
    document.getElementById(decodeURIComponent(location.hash.slice(1)));

  target
    ? target.scrollIntoView()
    : window.scrollTo({ top: 0, behavior: 'instant' });
}

export async function syncAuth() {
  const u = await currentUser().catch(() => null);

  if ((u?.id ?? null) !== renderedUser) render();
}

