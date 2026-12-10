import { appUrl } from './paths.js';
export const safeNext = (n) => (typeof n === 'string' && /^\/(?![/\\])/.test(n) ? n : '');
export const loginUrl = (next) => appUrl('/login?next=' + encodeURIComponent(safeNext(next) || '/dashboard'));
export const homeFor = (user) => (user?.role === 'admin' ? '/admin' : '/dashboard');

// Pakai: `const g = requireAuth(ctx); if (g) return g;`
export function requireAuth({ user }, { role, next } = {}) {
  if (!user) return { redirect: loginUrl(next ?? location.pathname + location.search) };
  if (role && user.role !== role) {
    return {
      title: 'Akses ditolak',
      html: `<section class="container center narrow section"><h1>Khusus admin</h1><p class="lead">Akunmu tidak memiliki akses ke halaman ini.</p><a class="btn btn-primary" href="${appUrl('/dashboard')}">Ke dashboard</a></section>`,
    };
  }
  return null;
}

// Halaman khusus tamu (login/daftar): pengguna yang sudah masuk dialihkan.
export function guestOnly({ user, query }) {
  return user ? { redirect: safeNext(query.get('next')) || homeFor(user) } : null;
}
