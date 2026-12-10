// Service database (PostgREST + RPC). Semua akses dibatasi RLS di server; filter di sini hanya untuk efisiensi.
import { supabase } from '../supabase.js';
import { BUCKETS } from '../config/supabase.js';
import { dataUrlToBlob, uploadSitePhoto, sitePhotoUrls, removeFiles } from './storage.js';

const check = ({ data, error }, msg = 'Permintaan gagal') => {
  if (error) throw new Error(friendly(error, msg));
  return data;
};
function friendly(e, fallback) {
  if (e.code === '42501') return 'Kamu tidak punya akses untuk tindakan ini.';
  if (e.code === '23514' && /foto/i.test(e.message)) return e.message;
  if (e.code === '22023' || e.code === '23514') return e.message || fallback;
  return fallback;
}
const one = (v) => (Array.isArray(v) ? v[0] : v) || null;

// ---------------------------------------------------------------- mapper -> bentuk objek yang dipakai frontend
const ORDER_COLS = `id, code, user_id, status, price_idr, unique_code, total_idr, reject_reason, paid_at, verified_at, created_at,
  template:templates(slug),
  site:birthday_sites(slug, recipient_name, sender_name, message, extra_messages, music),
  payments(id, method, proof_path, status, created_at)`;

function mapOrder(r) {
  const site = one(r.site) || {};
  const pays = [...(r.payments || [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const last = pays[0];
  return {
    id: r.id, code: r.code, slug: site.slug, userId: r.user_id, status: r.status,
    price: r.price_idr, uniqueCode: r.unique_code, total: r.total_idr,
    createdAt: Date.parse(r.created_at), rejectReason: r.reject_reason || '',
    paidAt: r.paid_at && Date.parse(r.paid_at), verifiedAt: r.verified_at && Date.parse(r.verified_at),
    paymentMethod: last?.method, proof: last?.proof_path || null,
    paymentId: pays.find((p) => p.status === 'pending')?.id || null,
    data: {
      recipient: site.recipient_name, sender: site.sender_name, template: one(r.template)?.slug,
      music: site.music, message: site.message, extras: site.extra_messages || [], photos: [],
    },
  };
}

// ---------------------------------------------------------------- profiles
export async function listProfiles() {
  const rows = check(await supabase.from('profiles').select('id, email, full_name, role'));
  return rows.map((p) => ({ id: p.id, email: p.email, role: p.role, name: p.full_name || p.email }));
}

// ---------------------------------------------------------------- pesanan
const ordersQuery = () => supabase.from('orders').select(ORDER_COLS).order('created_at', { ascending: false });
export const listOrders = async () => check(await ordersQuery()).map(mapOrder);
export const listMyOrders = async (userId) => check(await ordersQuery().eq('user_id', userId)).map(mapOrder);
export async function getOrderById(id) {
  const r = check(await supabase.from('orders').select(ORDER_COLS).eq('id', id).maybeSingle());
  return r ? mapOrder(r) : null;
}

// Pesanan + website (belum terbit) dibuat atomik di server; harga & status ditentukan server.
export async function createOrderWithSite(userId, d) {
  const row = check(await supabase.rpc('create_order_with_site', {
    p_template_slug: d.template, p_recipient: d.recipient, p_sender: d.sender,
    p_message: d.message, p_extras: d.extras || [], p_music: d.music || 'happy',
  }).single(), 'Gagal membuat pesanan');

  const uploaded = [];
  try {
    for (const dataUrl of d.photos || []) uploaded.push(await uploadSitePhoto(userId, row.order_id, await dataUrlToBlob(dataUrl)));
    if (uploaded.length) {
      check(await supabase.from('site_photos').insert(
        uploaded.map((storage_path, i) => ({ site_id: row.site_id, storage_path, sort_order: i }))), 'Gagal menyimpan foto');
    }
  } catch (e) {
    // Rollback: hapus pesanan (cascade ke website/foto) dan file yang sempat terunggah.
    await supabase.from('orders').delete().eq('id', row.order_id);
    await removeFiles(BUCKETS.photos, uploaded).catch(() => {});
    throw new Error(e.message || 'Gagal menyimpan foto. Pesanan dibatalkan, silakan coba lagi.');
  }
  return { id: row.order_id, code: row.code, slug: row.slug };
}

export async function removeOrder(id) {
  // Kumpulkan path file lebih dulu: baris foto/pembayaran ikut terhapus (cascade) bersama pesanan.
  const photos = check(await supabase.from('site_photos').select('storage_path, site:birthday_sites!inner(order_id)')
    .eq('site.order_id', id)).map((p) => p.storage_path);
  const proofs = check(await supabase.from('payments').select('proof_path').eq('order_id', id))
    .map((p) => p.proof_path).filter(Boolean);
  const { data, error } = await supabase.from('orders').delete().eq('id', id).select('id');
  if (error) throw new Error(friendly(error, 'Gagal menghapus pesanan'));
  if (!data?.length) throw new Error('Pesanan tidak bisa dihapus pada status ini.');
  await Promise.allSettled([removeFiles(BUCKETS.photos, photos), removeFiles(BUCKETS.proofs, proofs)]);
}

// ---------------------------------------------------------------- website publik (/b/:slug)
export async function getSiteBySlug(slug, { viewerId = null } = {}) {
  const cols = `id, slug, recipient_name, sender_name, message, extra_messages, music, is_published,
    template:templates(slug), photos:site_photos(storage_path, sort_order)`;
  const s = check(await supabase.from('birthday_sites').select(cols).eq('slug', slug).maybeSingle());
  if (!s) return null;
  const photos = [...(s.photos || [])].sort((a, b) => a.sort_order - b.sort_order);
  const urls = await sitePhotoUrls(photos.map((p) => p.storage_path)).catch(() => ({}));
  return {
    id: s.id, slug: s.slug, // Situs belum terbit hanya terbaca oleh pemilik/admin (RLS), jadi pemirsa = pemilik. owner_id tidak perlu diminta.
    userId: s.is_published ? null : viewerId, status: s.is_published ? 'active' : 'inactive',
    data: {
      recipient: s.recipient_name, sender: s.sender_name, template: one(s.template)?.slug, music: s.music,
      message: s.message, extras: s.extra_messages || [], photos: photos.map((p) => urls[p.storage_path]).filter(Boolean),
    },
  };
}

// ---------------------------------------------------------------- pembayaran (lewat RPC)
export async function submitPayment(orderId, { method, proofPath }) {
  check(await supabase.rpc('submit_payment', { p_order_id: orderId, p_method: method, p_proof_path: proofPath || null }),
    'Gagal mengirim pembayaran');
}
export async function reviewPayment(paymentId, approve, reason = null) {
  check(await supabase.rpc('review_payment', { p_payment_id: paymentId, p_approve: approve, p_reason: reason }),
    'Gagal memproses pembayaran');
}

// ---------------------------------------------------------------- pengaturan & template
export async function getSetting(key) {
  const r = check(await supabase.from('app_settings').select('value').eq('key', key).maybeSingle());
  return r?.value ?? null;
}
export async function listTemplates() {
  return check(await supabase.from('templates').select('slug, name, tagline, description, eyebrow, colors, price_idr, preview_path')
    .eq('is_active', true).order('sort_order'));
}
