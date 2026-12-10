// Konfigurasi Supabase (HANYA kunci publik). Dibaca dari environment variable Vite.
// service_role / secret key TIDAK BOLEH ada di frontend: file ini menolaknya.
const env = import.meta.env ?? {};

const url = (env.VITE_SUPABASE_URL || '').trim();
const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

function jwtRole(key) {
  try {
    const part = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).role;
  } catch { return null; }
}

function assertPublicKeyOnly() {
  const leaked = Object.keys(env).filter((k) => /service[_-]?role|secret/i.test(k));
  if (leaked.length) throw new Error(`Variabel ${leaked.join(', ')} tidak boleh ada di frontend. Hapus dari .env.`);
  if (anonKey.startsWith('sb_secret_') || jwtRole(anonKey) === 'service_role')
    throw new Error('Kunci service_role/secret terdeteksi di VITE_SUPABASE_ANON_KEY. Pakai kunci anon/publishable saja.');
}

export const supabaseConfigured = Boolean(url && anonKey);
if (supabaseConfigured) assertPublicKeyOnly();

// Mode demo localStorage HANYA untuk pengembangan lokal (npm run dev). Di build produksi, backend wajib terkonfigurasi.
export const backendMissing = !supabaseConfigured && !env.DEV;

export const supabaseConfig = Object.freeze({ url, anonKey });

export const BUCKETS = Object.freeze({
  templates: 'template-assets',   // publik
  photos: 'birthday-photos',      // privat
  proofs: 'payment-proofs',       // privat
});
