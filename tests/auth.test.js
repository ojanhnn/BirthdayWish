// Jalankan: npm test  (node --test, tanpa dependensi tambahan)
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.location = { pathname: '/dashboard', search: '', origin: 'http://localhost' };

const { validate, checkPhone } = await import('../src/validation.js');
const { requireAuth, guestOnly, safeNext, loginUrl, homeFor } = await import('../src/guards.js');
const demo = await import('../src/services/demo.js');

test('validasi registrasi', () => {
  assert.deepEqual(validate('register', { name: 'Ani', email: 'ani@x.id', password: 'abcd1234', confirm: 'abcd1234' }), {});
  const e = validate('register', { name: '', email: 'salah', password: 'abc', confirm: 'x' });
  assert.deepEqual(Object.keys(e).sort(), ['confirm', 'email', 'name', 'password']);
  assert.ok(validate('register', { name: 'Ani', email: 'a@b.id', password: 'abcdefgh', confirm: 'abcdefgh' }).password); // tanpa angka
});
test('validasi login & profil', () => {
  assert.deepEqual(validate('login', { email: 'a@b.id', password: 'x' }), {});
  assert.ok(validate('login', { email: 'a@b', password: '' }).password);
  assert.equal(checkPhone(''), ''); assert.equal(checkPhone('+62 812 3456 7890'), '');
  assert.ok(checkPhone('12ab')); assert.ok(checkPhone('123'));
});
test('proteksi halaman & redirect', () => {
  assert.equal(requireAuth({ user: null }).redirect, '/login?next=%2Fdashboard');
  assert.equal(requireAuth({ user: { role: 'customer' } }), null);
  assert.match(requireAuth({ user: { role: 'customer' } }, { role: 'admin' }).html, /Khusus admin/); // customer tidak bisa ke admin
  assert.equal(requireAuth({ user: { role: 'admin' } }, { role: 'admin' }), null);
  assert.equal(guestOnly({ user: { role: 'customer' }, query: new URLSearchParams('') }).redirect, '/dashboard');
  assert.equal(guestOnly({ user: { role: 'admin' }, query: new URLSearchParams('') }).redirect, '/admin');
  assert.equal(guestOnly({ user: null, query: new URLSearchParams('') }), null);
});
test('next aman dari open redirect', () => {
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '']) assert.equal(safeNext(bad), '');
  assert.equal(safeNext('/create?x=1'), '/create?x=1');
  assert.equal(loginUrl('//evil.com'), '/login?next=%2Fdashboard');
});
test('registrasi publik selalu customer (mode demo)', () => {
  demo.seed();
  const u = demo.register({ name: 'Budi', email: 'Budi@X.id', password: 'abcd1234', role: 'admin' });
  assert.equal(u.role, 'customer'); assert.equal(homeFor(u), '/dashboard');
  assert.throws(() => demo.register({ name: 'Budi', email: 'budi@x.id', password: 'abcd1234' }), /sudah terdaftar/);
});
test('login, session persisten, logout, isolasi data (mode demo)', () => {
  demo.logout();
  assert.equal(demo.currentUser(), null);
  assert.throws(() => demo.login({ email: 'budi@x.id', password: 'salah' }), /salah/);
  demo.login({ email: 'budi@x.id', password: 'abcd1234' });
  assert.equal(demo.currentUser().email, 'budi@x.id'); // "refresh": dibaca ulang dari storage
  const mine = demo.createOrder(demo.currentUser().id, { template: 'elegant-cream', recipient: 'Ani' });
  demo.register({ name: 'Cici', email: 'cici@x.id', password: 'abcd1234' });
  assert.equal(demo.myOrders(demo.currentUser().id).some((o) => o.id === mine.id), false); // pelanggan lain tidak melihat
  demo.logout();
  assert.equal(demo.currentUser(), null);
});
test('ubah profil & kata sandi (mode demo)', () => {
  demo.login({ email: 'budi@x.id', password: 'abcd1234' });
  assert.equal(demo.updateProfile({ name: 'Budi S', phone: '0812345678' }).name, 'Budi S');
  assert.throws(() => demo.changePassword({ password: 'abcd1234' }), /berbeda/);
  demo.changePassword({ password: 'baru12345' });
  demo.logout();
  assert.throws(() => demo.login({ email: 'budi@x.id', password: 'abcd1234' }));
  demo.login({ email: 'budi@x.id', password: 'baru12345' });
});
