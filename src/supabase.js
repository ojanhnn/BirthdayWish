// Klien Supabase tunggal. null bila belum dikonfigurasi (aplikasi jatuh ke mode demo localStorage).
import { createClient } from '@supabase/supabase-js';
import { supabaseConfig, supabaseConfigured } from './config/supabase.js';

export { supabaseConfigured };
export const supabase = supabaseConfigured
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
