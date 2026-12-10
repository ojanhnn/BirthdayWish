import { defineConfig, loadEnv } from 'vite';

// Gagalkan build bila kunci rahasia Supabase ikut terbawa ke variabel VITE_*.
const guardSecrets = (mode) => ({
  name: 'guard-supabase-secrets',
  config() {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const bad = Object.keys(env).filter((k) => /service[_-]?role|secret/i.test(k));
    const key = env.VITE_SUPABASE_ANON_KEY || '';
    let role = null;
    try { role = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString()).role; } catch { /* bukan JWT */ }
    if (bad.length || key.startsWith('sb_secret_') || role === 'service_role')
      throw new Error('Kunci rahasia Supabase terdeteksi di env VITE_*. Hapus; hanya anon/publishable key yang boleh di frontend.');
  },
});

// SPA: semua path (mis. /b/:slug) dilayani index.html.
export default defineConfig(({ mode }) => ({ base: '/BirthdayWish/', appType: 'spa', plugins: [guardSecrets(mode)] }));
