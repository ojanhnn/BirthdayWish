// Service Supabase Storage. Konvensi path privat: {user_id}/{order_id}/{uuid}.jpg
import { supabase } from '../supabase.js';
import { BUCKETS } from '../config/supabase.js';

const err = (e, fallback) => new Error(e?.message ? `${fallback}: ${e.message}` : fallback);

export async function dataUrlToBlob(dataUrl) {
  return (await fetch(dataUrl)).blob();
}

async function upload(bucket, userId, orderId, blob) {
  const path = `${userId}/${orderId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw err(error, 'Gagal mengunggah file');
  return path;
}
export const uploadSitePhoto = (userId, orderId, blob) => upload(BUCKETS.photos, userId, orderId, blob);
export const uploadPaymentProof = (userId, orderId, blob) => upload(BUCKETS.proofs, userId, orderId, blob);

// Peta path -> signed URL. Gagal satu path tidak membatalkan yang lain.
export async function signedUrls(bucket, paths, expiresIn = 3600) {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, expiresIn);
  if (error) throw err(error, 'Gagal memuat file');
  return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
}
export const sitePhotoUrls = (paths, ttl) => signedUrls(BUCKETS.photos, paths, ttl);
export async function proofUrl(path) {
  return (await signedUrls(BUCKETS.proofs, [path], 600))[path] || null;
}

export async function removeFiles(bucket, paths) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) throw err(error, 'Gagal menghapus file');
}

// Aset template (bucket publik). path = objek di bucket template-assets.
export const templateAssetUrl = (path) =>
  path ? supabase.storage.from(BUCKETS.templates).getPublicUrl(path).data.publicUrl : null;
