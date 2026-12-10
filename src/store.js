// Fasad data aplikasi. Halaman hanya memanggil modul ini.
//  - Supabase terkonfigurasi (.env)  -> services/{auth,db,storage}.js
//  - Belum terkonfigurasi            -> services/demo.js (localStorage, hanya untuk demo lokal)
// Semua fungsi async agar bentuknya sama di kedua mode.
import { supabaseConfigured, backendMissing } from './config/supabase.js';
import { PAYMENT } from './config.js';
import * as demo from './services/demo.js';
import * as auth from './services/auth.js';
import * as db from './services/db.js';
import * as storage from './services/storage.js';

export const isRemote = supabaseConfigured;
const R = supabaseConfigured;

export const initStore = async () => { if (backendMissing) throw new Error('Supabase belum dikonfigurasi'); if (!R) demo.seed(); };

// ---- Auth
export const currentUser = async () => (R ? auth.currentUser() : demo.currentUser());
export const register = async (f) => (R ? auth.register(f) : demo.register(f));
export const login = async (f) => (R ? auth.login(f) : demo.login(f));
export const logout = async () => (R ? auth.logout() : demo.logout());
export const updateProfile = async (f) => (R ? auth.updateProfile(f) : demo.updateProfile(f));
export const changePassword = async (f) => (R ? auth.changePassword(f) : demo.changePassword(f));
export const onAuthChange = (cb) => { if (R) auth.onAuthChange(cb); };
export const allUsers = async () => (R ? db.listProfiles() : demo.allUsers());

// ---- Pesanan
export const allOrders = async () => (R ? db.listOrders() : demo.allOrders());
export const myOrders = async (userId) => (R ? db.listMyOrders(userId) : demo.myOrders(userId));
export const getOrder = async (id) => (R ? db.getOrderById(id) : demo.getOrder(id));
export const deleteOrder = async (id) => (R ? db.removeOrder(id) : demo.deleteOrder(id));

export async function createOrder(userId, data) {
  return R ? db.createOrderWithSite(userId, data) : demo.createOrder(userId, data);
}

// Website publik. Di mode Supabase, RLS yang menentukan apa yang boleh terlihat.
export async function getBySlug(slug, user) {
  if (!R) return demo.getBySlug(slug);
  return db.getSiteBySlug(slug, { viewerId: user?.id ?? null });
}

// ---- Pembayaran (alur lengkap checkout/admin dikerjakan di tahap berikutnya)
// proof: data URL gambar (hasil compressImage) atau null.
export async function submitPayment(order, { method, proof }) {
  if (!R) return demo.updateOrder(order.id, { status: 'pending_verification', paymentMethod: method, proof, paidAt: Date.now(), rejectReason: '' });
  let proofPath = null;
  if (proof) proofPath = await storage.uploadPaymentProof(order.userId, order.id, await storage.dataUrlToBlob(proof));
  try { await db.submitPayment(order.id, { method, proofPath }); }
  catch (e) { if (proofPath) await storage.removeFiles('payment-proofs', [proofPath]).catch(() => {}); throw e; }
}
export async function reviewPayment(order, approve, reason = '') {
  if (!R) return demo.updateOrder(order.id, approve ? { status: 'active', verifiedAt: Date.now() } : { status: 'rejected', rejectReason: reason });
  if (!order.paymentId) throw new Error('Tidak ada pembayaran yang menunggu verifikasi.');
  return db.reviewPayment(order.paymentId, approve, reason);
}
// Sumber gambar bukti: data URL (demo) atau signed URL berumur pendek (Supabase).
export async function proofSrc(order) {
  if (!order.proof) return null;
  return R ? storage.proofUrl(order.proof) : order.proof;
}

// ---- Pengaturan
export async function getPaymentInfo() {
  if (!R) return PAYMENT;
  try {
    const v = await db.getSetting('payment_info');
    if (!v) return PAYMENT;
    return { configured: Boolean(v.configured), banks: v.banks?.length ? v.banks : PAYMENT.banks, qrisImage: v.qris_image || '' };
  } catch { return PAYMENT; }
}
