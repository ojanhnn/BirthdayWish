// Validasi form (murni, tanpa DOM) agar bisa dipakai ulang dan diuji. Setiap fungsi mengembalikan pesan error atau ''.
// Validasi ini untuk pengalaman pengguna; penegakan sesungguhnya ada di Supabase Auth, constraint, dan RLS.
export const LIMITS = Object.freeze({ nameMin: 2, nameMax: 80, passwordMin: 8, passwordMax: 72, phoneMax: 20 });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const checkName = (v = '') => {
  const s = v.trim();
  if (!s) return 'Nama wajib diisi.';
  if (s.length < LIMITS.nameMin) return `Nama minimal ${LIMITS.nameMin} karakter.`;
  if (s.length > LIMITS.nameMax) return `Nama maksimal ${LIMITS.nameMax} karakter.`;
  return '';
};

export const checkEmail = (v = '') => {
  const s = v.trim();
  if (!s) return 'Email wajib diisi.';
  if (s.length > 254 || !EMAIL_RE.test(s)) return 'Format email tidak valid.';
  return '';
};

// strict=true untuk membuat/mengganti kata sandi; login cukup memastikan terisi.
export const checkPassword = (v = '', strict = true) => {
  if (!v) return 'Kata sandi wajib diisi.';
  if (!strict) return '';
  if (v.length < LIMITS.passwordMin) return `Kata sandi minimal ${LIMITS.passwordMin} karakter.`;
  if (v.length > LIMITS.passwordMax) return `Kata sandi maksimal ${LIMITS.passwordMax} karakter.`;
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'Kata sandi harus mengandung huruf dan angka.';
  return '';
};

export const checkConfirm = (pw = '', confirm = '') => {
  if (!confirm) return 'Ulangi kata sandi.';
  return pw === confirm ? '' : 'Konfirmasi kata sandi tidak sama.';
};

// Telepon opsional: 8-15 digit, boleh diawali + dan berisi spasi/tanda hubung.
export const checkPhone = (v = '') => {
  const s = v.trim();
  if (!s) return '';
  if (s.length > LIMITS.phoneMax || !/^\+?[\d\s-]+$/.test(s)) return 'Nomor telepon hanya boleh berisi angka, spasi, "-" dan awalan "+".';
  const digits = s.replace(/\D/g, '').length;
  return digits >= 8 && digits <= 15 ? '' : 'Nomor telepon harus 8-15 digit.';
};
export const normalizePhone = (v = '') => v.trim().replace(/\s+/g, ' ');

const SCHEMAS = {
  login: (f) => ({ email: checkEmail(f.email), password: checkPassword(f.password, false) }),
  register: (f) => ({
    name: checkName(f.name), email: checkEmail(f.email),
    password: checkPassword(f.password), confirm: checkConfirm(f.password, f.confirm),
  }),
  profile: (f) => ({ name: checkName(f.name), phone: checkPhone(f.phone) }),
  password: (f) => ({ password: checkPassword(f.password), confirm: checkConfirm(f.password, f.confirm) }),
};

// -> object berisi hanya field yang bermasalah ({} berarti valid)
export function validate(schema, values) {
  const all = SCHEMAS[schema](values);
  return Object.fromEntries(Object.entries(all).filter(([, m]) => m));
}
