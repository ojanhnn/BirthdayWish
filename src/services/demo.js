// Lapisan data DEMO berbasis localStorage. Dipakai hanya bila Supabase belum dikonfigurasi (lihat src/store.js).
import { getTemplate, sampleData } from '../templates.js';

const K = { users: 'bw_users', session: 'bw_session', orders: 'bw_orders' };
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const uid = () => Math.random().toString(36).slice(2, 10);
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);

export function seed() {
  const users = rd(K.users, []);
  if (!users.some((u) => u.role === 'admin')) {
    users.push({ id: 'admin', name: 'Admin Demo', email: 'admin@birthdaywish.local', password: 'admin123', role: 'admin' });
    wr(K.users, users);
  }
  const orders = rd(K.orders, []);
  if (!orders.some((o) => o.slug === 'contoh')) {
    orders.push({ id: 'demo', code: 'BW-DEMO', slug: 'contoh', userId: 'system', status: 'active',
      price: 99000, uniqueCode: 0, total: 99000, createdAt: Date.now(), data: sampleData('elegant-cream') });
    wr(K.orders, orders);
  }
}

// ---- Auth (demo: kata sandi tersimpan polos di browser, JANGAN dipakai produksi)
export const allUsers = () => rd(K.users, []);
export const currentUser = () => { const id = rd(K.session, null); return allUsers().find((u) => u.id === id) || null; };
export function register({ name, email, password }) {
  email = email.trim().toLowerCase();
  const users = allUsers();
  if (users.some((u) => u.email === email)) throw new Error('Email sudah terdaftar. Silakan masuk.');
  const u = { id: uid(), name: name.trim(), email, password, role: 'customer' };
  users.push(u); wr(K.users, users); wr(K.session, u.id);
  return u;
}
export function login({ email, password }) {
  const u = allUsers().find((x) => x.email === email.trim().toLowerCase() && x.password === password);
  if (!u) throw new Error('Email atau kata sandi salah.');
  wr(K.session, u.id);
  return u;
}
export const logout = () => localStorage.removeItem(K.session);
export function updateProfile({ name, phone }) {
  const users = allUsers(), id = rd(K.session, null), i = users.findIndex((u) => u.id === id);
  if (i < 0) throw new Error('Sesi berakhir. Silakan masuk lagi.');
  users[i] = { ...users[i], name: name.trim(), fullName: name.trim(), phone: phone.trim() };
  wr(K.users, users);
  return users[i];
}
export function changePassword({ password }) {
  const users = allUsers(), id = rd(K.session, null), i = users.findIndex((u) => u.id === id);
  if (i < 0) throw new Error('Sesi berakhir. Silakan masuk lagi.');
  if (users[i].password === password) throw new Error('Kata sandi baru harus berbeda dari yang lama.');
  users[i] = { ...users[i], password };
  wr(K.users, users);
}

// ---- Pesanan
export const allOrders = () => rd(K.orders, []);
export const myOrders = (userId) => allOrders().filter((o) => o.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
export const getOrder = (id) => allOrders().find((o) => o.id === id);
export const getBySlug = (slug) => allOrders().find((o) => o.slug === slug);

export function createOrder(userId, data) {
  const t = getTemplate(data.template);
  const id = uid();
  const unique = Math.floor(100 + Math.random() * 899);
  const o = {
    id, code: 'BW-' + id.slice(0, 5).toUpperCase(),
    slug: (slugify(data.recipient) || 'ucapan') + '-' + uid().slice(0, 4),
    userId, status: 'awaiting_payment', price: t.price, uniqueCode: unique, total: t.price + unique,
    createdAt: Date.now(), data,
  };
  const orders = allOrders(); orders.push(o);
  if (!wr(K.orders, orders)) throw new Error('Penyimpanan browser penuh. Kurangi jumlah atau ukuran foto.');
  return o;
}
export function updateOrder(id, patch) {
  const orders = allOrders();
  const i = orders.findIndex((o) => o.id === id);
  if (i < 0) return null;
  orders[i] = { ...orders[i], ...patch };
  if (!wr(K.orders, orders)) throw new Error('Penyimpanan browser penuh. Coba bukti bayar yang lebih kecil.');
  return orders[i];
}
export const deleteOrder = (id) => wr(K.orders, allOrders().filter((o) => o.id !== id));
