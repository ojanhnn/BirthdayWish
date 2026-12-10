// Service autentikasi (Supabase Auth). Tidak ada sistem auth manual: kata sandi, sesi, dan token dikelola Supabase.
// Peran diambil dari tabel profiles (dijaga RLS & GRANT), bukan dari metadata yang bisa dikirim klien.
import { supabase } from '../supabase.js';
import { validate, normalizePhone } from '../validation.js';
import { appUrl } from '../paths.js';

const MESSAGES = [
  [/invalid login credentials/i, 'Email atau kata sandi salah.'],
  [/already registered|already been registered/i, 'Email sudah terdaftar. Silakan masuk.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masuk kamu.'],
  [/password should be at least|weak password|password is too short/i, 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan huruf dan angka.'],
  [/different from the old|same as the old/i, 'Kata sandi baru harus berbeda dari yang lama.'],
  [/reauthentication|recently logged in/i, 'Demi keamanan, keluar lalu masuk lagi sebelum mengganti kata sandi.'],
  [/rate limit|too many|over_email_send_rate/i, 'Terlalu banyak percobaan. Coba lagi beberapa saat.'],
  [/invalid email|unable to validate email/i, 'Format email tidak valid.'],
  [/signups? not allowed|signup is disabled/i, 'Pendaftaran sedang dinonaktifkan.'],
  [/failed to fetch|network|load failed/i, 'Tidak dapat terhubung ke server. Periksa koneksi internetmu.'],
];
const fail = (error) => {
  const m = error?.message || '';
  throw new Error(MESSAGES.find(([re]) => re.test(m))?.[1] || 'Terjadi kesalahan. Coba lagi.');
};
const invalid = (errors) => { const first = Object.values(errors)[0]; if (first) throw new Error(first); };

let cache = null; // { id, user }
const toUser = (p, authUser) => ({
  id: p.id, email: p.email || authUser?.email || '', role: p.role === 'admin' ? 'admin' : 'customer',
  phone: p.phone || '',
  name: p.full_name?.trim() || (authUser?.email || p.email || 'Pengguna').split('@')[0],
  fullName: p.full_name?.trim() || '',
});
const isAuthError = (e) => e && (e.status === 401 || e.code === 'PGRST301' || /jwt/i.test(e.message || ''));

// Pengguna aktif, atau null bila belum login. Session dibaca dari penyimpanan lokal (persisten antar refresh).
export async function currentUser() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { cache = null; return null; }
  if (cache?.id === session.user.id) return cache.user;

  const q = () => supabase.from('profiles').select('id, email, full_name, phone, role').eq('id', session.user.id).maybeSingle();
  let { data: p, error } = await q();
  if (!error && !p) ({ data: p, error } = await q()); // trigger pembuat profil bisa tertunda sesaat
  if (error && isAuthError(error)) { await supabase.auth.signOut({ scope: 'local' }); cache = null; return null; } // token tidak lagi valid
  if (p) { cache = { id: p.id, user: toUser(p, session.user) }; return cache.user; }

  // Profil belum terbaca (jaringan/trigger): tetap anggap login sebagai customer, tanpa di-cache. RLS tetap membatasi data.
  return toUser({ id: session.user.id, email: session.user.email, full_name: session.user.user_metadata?.full_name, role: 'customer' }, session.user);
}

export async function register({ name, email, password }) {
  invalid(validate('register', { name, email, password, confirm: password }));
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(), password,
    // Hanya full_name yang dikirim. Peran SELALU 'customer' (ditetapkan trigger database), tidak bisa diatur lewat registrasi.
    options: { data: { full_name: name.trim() }, emailRedirectTo: `${location.origin}${appUrl('/login')}` },
  });
  if (error) fail(error);
  // Email sudah terdaftar + konfirmasi email aktif: Supabase mengembalikan user tanpa identities (bukan error).
  if (data.user && data.user.identities?.length === 0) throw new Error('Email sudah terdaftar. Silakan masuk.');
  cache = null;
  if (!data.session) return { pendingConfirmation: true };
  return currentUser();
}

export async function login({ email, password }) {
  invalid(validate('login', { email, password }));
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) fail(error);
  cache = null;
  return currentUser();
}

// Keluar dari perangkat ini saja (scope local); sesi di perangkat lain tidak ikut dicabut.
export async function logout() {
  cache = null;
  try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* sesi lokal tetap dihapus */ }
}

// Hanya full_name dan phone: itulah satu-satunya kolom yang boleh ditulis klien (GRANT), dan RLS membatasi ke baris sendiri.
export async function updateProfile({ name, phone }) {
  invalid(validate('profile', { name, phone }));
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Sesi berakhir. Silakan masuk lagi.');
  const { data, error } = await supabase.from('profiles')
    .update({ full_name: name.trim(), phone: normalizePhone(phone) || null })
    .eq('id', session.user.id).select('id, email, full_name, phone, role').maybeSingle();
  if (error || !data) throw new Error(error?.code === '42501' ? 'Kamu tidak punya akses untuk tindakan ini.' : 'Profil gagal disimpan. Coba lagi.');
  cache = { id: data.id, user: toUser(data, session.user) };
  return cache.user;
}

export async function changePassword({ password }) {
  invalid(validate('password', { password, confirm: password }));
  const { error } = await supabase.auth.updateUser({ password });
  if (error) fail(error);
}

// Callback ditunda agar tidak memanggil Supabase di dalam handler auth (menghindari deadlock).
export function onAuthChange(cb) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') cache = null;
    setTimeout(() => cb(event), 0);
  });
}
