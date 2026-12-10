import { login, register, isRemote } from '../store.js';
import { navigate } from '../router.js';
import { toast } from '../ui.js';
import { guestOnly, homeFor, safeNext } from '../guards.js';
import { field, showErrors, setMessage, clearOnInput } from '../forms.js';
import { validate } from '../validation.js';
import { appUrl } from '../paths.js';

export function authPage(mode, ctx) {
  const redirect = guestOnly(ctx); // sudah login -> alihkan
  if (redirect) return redirect;
  const next = safeNext(ctx.query.get('next') || '');
  const isLogin = mode === 'login';
  const q = next ? `?next=${encodeURIComponent(next)}` : '';
  return {
    title: isLogin ? 'Masuk' : 'Daftar',
    html: `<section class="container auth section">
      <form class="card form" novalidate>
        <h1 class="h2">${isLogin ? 'Masuk ke akunmu' : 'Buat akun baru'}</h1>
        <p class="muted">${isLogin ? 'Kelola pesanan dan website ucapanmu.' : 'Gratis. Bayar hanya saat website siap.'}</p>
        ${isLogin ? '' : field({ name: 'name', label: 'Nama', autocomplete: 'name', attrs: 'maxlength="80" required' })}
        ${field({ name: 'email', label: 'Email', type: 'email', autocomplete: 'email', attrs: 'required' })}
        ${field({ name: 'password', label: 'Kata sandi', type: 'password', autocomplete: isLogin ? 'current-password' : 'new-password', attrs: 'required' })}
        ${isLogin ? '' : `<p class="hint">Minimal 8 karakter, kombinasi huruf dan angka.</p>
          ${field({ name: 'confirm', label: 'Ulangi kata sandi', type: 'password', autocomplete: 'new-password', attrs: 'required' })}`}
        <p role="alert" hidden></p>
        <button class="btn btn-primary block">${isLogin ? 'Masuk' : 'Daftar'}</button>
        <p class="small center">${isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}
          <a class="link" href="${appUrl((isLogin ? '/register' : '/login') + q)}">${isLogin ? 'Daftar' : 'Masuk'}</a></p>
        ${isRemote ? '' : `<div class="note"><b>Mode demo.</b> Akun disimpan di localStorage browser ini. Supabase belum dikonfigurasi (.env).
          ${isLogin ? `<br>Admin demo: <code>admin@birthdaywish.local</code> / <code>admin123</code>` : ''}</div>`}
      </form></section>`,
    mount(el) {
      const form = el.querySelector('form'), msg = form.querySelector('p[role=alert]');
      const btn = form.querySelector('button.btn');
      setMessage(msg);
      clearOnInput(form);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (btn.disabled) return; // cegah submit ganda
        const f = Object.fromEntries(new FormData(form));
        setMessage(msg);
        const errors = validate(mode, f);
        showErrors(form, errors);
        if (Object.keys(errors).length) return;
        btn.disabled = true;
        try {
          const u = isLogin ? await login(f) : await register(f);
          if (u?.pendingConfirmation) {
            form.reset();
            setMessage(msg, 'Akun dibuat. Kami mengirim tautan konfirmasi ke emailmu. Buka tautan itu, lalu masuk.', 'success');
            return;
          }
          if (!u) throw new Error('Gagal memuat akun. Coba masuk lagi.');
          toast(isLogin ? `Selamat datang kembali, ${u.name.split(' ')[0]}!` : 'Akun berhasil dibuat. Selamat datang!');
          navigate(next || homeFor(u));
        } catch (ex) { setMessage(msg, ex.message); }
        finally { btn.disabled = false; }
      });
    },
  };
}
