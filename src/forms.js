// Helper form: markup field dengan slot error + penerapan hasil validasi (aksesibel: aria-invalid, fokus ke field pertama yang salah).
import { esc } from './ui.js';

export const field = ({ name, label, type = 'text', value = '', autocomplete = '', attrs = '' }) =>
  `<label class="field" data-field="${name}"><span>${label}</span>
    <input name="${name}" type="${type}" value="${esc(value)}" autocomplete="${autocomplete}" aria-describedby="err-${name}" ${attrs}>
    <small class="field-err" id="err-${name}" hidden></small></label>`;

export function showErrors(form, errors = {}) {
  for (const el of form.querySelectorAll('[data-field]')) {
    const msg = errors[el.dataset.field] || '';
    const out = el.querySelector('.field-err');
    out.textContent = msg; out.hidden = !msg;
    el.querySelector('input').setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  form.querySelector('[aria-invalid="true"]')?.focus();
}

// Pesan di level form: kind = 'error' | 'success'
export function setMessage(el, text = '', kind = 'error') {
  el.className = kind === 'success' ? 'success' : 'error';
  el.textContent = text; el.hidden = !text;
}

// Bersihkan error sebuah field begitu pengguna mulai mengetik lagi.
export function clearOnInput(form) {
  form.addEventListener('input', (e) => {
    const wrap = e.target.closest('[data-field]');
    if (!wrap) return;
    wrap.querySelector('.field-err').hidden = true;
    e.target.setAttribute('aria-invalid', 'false');
  });
}
