import './styles/main.css';
import './styles/birthday.css';
import { initStore, logout, onAuthChange } from './store.js';
import { backendMissing } from './config/supabase.js';
import { add, render, navigate, syncAuth } from './router.js';
import { toast } from './ui.js';
import { profilePage } from './pages/profile.js';
import { homePage } from './pages/home.js';
import { catalogPage, templatePreviewPage } from './pages/templates.js';
import { authPage } from './pages/auth.js';
import { dashboardPage } from './pages/dashboard.js';
import { createPage } from './pages/create.js';
import { checkoutPage } from './pages/checkout.js';
import { adminPage } from './pages/admin.js';
import { publicPage } from './pages/public.js';

add('/', homePage);
add('/templates', catalogPage);
add('/templates/:id', templatePreviewPage);
add('/login', (c) => authPage('login', c));
add('/register', (c) => authPage('register', c));
add('/dashboard', dashboardPage);
add('/profile', profilePage);
add('/create', createPage);
add('/checkout/:id', checkoutPage);
add('/admin', adminPage);
add('/b/:slug', publicPage);

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (a && e.button === 0 && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey
    && !a.target && !a.hasAttribute('download') && a.origin === location.origin) {
    e.preventDefault();
    navigate(a.pathname + a.search + a.hash);
    return;
  }
  if (e.target.closest('.nav-toggle')) document.querySelector('.nav')?.classList.toggle('open');
  if (e.target.closest('[data-logout]')) logout().finally(() => { navigate('/'); toast('Kamu sudah keluar.'); });
});
window.addEventListener('popstate', render);
onAuthChange((event) => { if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') syncAuth(); });
window.addEventListener('storage', (e) => { if (e.key === 'bw_session') syncAuth(); }); // mode demo: sinkron antar tab
if (backendMissing) {
  document.getElementById('app').innerHTML = '<section class="container center narrow section"><h1>Konfigurasi belum lengkap</h1><p class="lead">Situs ini belum terhubung ke Supabase. Pemilik situs perlu mengisi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY saat build.</p></section>';
} else {
  initStore().catch(console.error).finally(render);
}
