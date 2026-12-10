import { updateProfile, changePassword } from '../store.js';
import { toast } from '../ui.js';
import { requireAuth } from '../guards.js';
import { field, showErrors, setMessage, clearOnInput } from '../forms.js';
import { validate } from '../validation.js';
import { esc } from '../ui.js';

export function profilePage(ctx) {
  const g = requireAuth(ctx); if (g) return g;
  const { user } = ctx;
  return {
    title: 'Profil',
    html: `<section class="container section">
      <h1 class="h2">Profil saya</h1><p class="muted">Kelola data akun dan kata sandimu.</p>
      <div class="two-col profile">
        <form class="card form" id="profile-form" novalidate>
          <h2 class="h3">Data diri</h2>
          <label class="field"><span>Email</span><input value="${esc(user.email)}" disabled aria-describedby="email-note"><small class="hint" id="email-note">Email tidak dapat diubah di sini.</small></label>
          ${field({ name: 'name', label: 'Nama', value: user.fullName || user.name, autocomplete: 'name', attrs: 'maxlength="80" required' })}
          ${field({ name: 'phone', label: 'Nomor telepon (opsional)', type: 'tel', value: user.phone, autocomplete: 'tel', attrs: 'maxlength="20" placeholder="+62 812 3456 7890"' })}
          <p role="alert" hidden></p>
          <button class="btn btn-primary">Simpan perubahan</button>
        </form>
        <form class="card form" id="password-form" novalidate>
          <h2 class="h3">Ganti kata sandi</h2>
          ${field({ name: 'password', label: 'Kata sandi baru', type: 'password', autocomplete: 'new-password', attrs: 'required' })}
          <p class="hint">Minimal 8 karakter, kombinasi huruf dan angka.</p>
          ${field({ name: 'confirm', label: 'Ulangi kata sandi baru', type: 'password', autocomplete: 'new-password', attrs: 'required' })}
          <p role="alert" hidden></p>
          <button class="btn btn-ghost">Ganti kata sandi</button>
        </form>
      </div></section>`,
    mount(el) {
      const bind = (form, schema, action, okText, after) => {
        const msg = form.querySelector('p[role=alert]'), btn = form.querySelector('button.btn');
        clearOnInput(form);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (btn.disabled) return;
          const f = Object.fromEntries(new FormData(form));
          setMessage(msg);
          const errors = validate(schema, f);
          showErrors(form, errors);
          if (Object.keys(errors).length) return;
          btn.disabled = true;
          try { await action(f); after?.(form); setMessage(msg, okText, 'success'); toast(okText); }
          catch (ex) { setMessage(msg, ex.message); }
          finally { btn.disabled = false; }
        });
      };
      bind(el.querySelector('#profile-form'), 'profile', updateProfile, 'Profil berhasil disimpan.');
      bind(el.querySelector('#password-form'), 'password', changePassword, 'Kata sandi berhasil diganti.', (f) => f.reset());
    },
  };
}
