export const TEMPLATES = [
  { id: 'elegant-cream', name: 'Elegant Cream', tag: 'Hangat dan klasik', price: 99000,
    desc: 'Krim hangat dengan tipografi serif yang tenang. Cocok untuk keluarga dan sahabat.',
    eyebrow: 'Dengan segenap hati', colors: ['#f7f0e3', '#b98a6a', '#3a3330'] },
  { id: 'soft-romance', name: 'Soft Romance', tag: 'Lembut dan puitis', price: 129000,
    desc: 'Dusty rose dengan kelopak yang jatuh perlahan. Untuk pasangan dan orang tersayang.',
    eyebrow: 'Untuk kamu yang kusayang', colors: ['#f7e6e4', '#c9868c', '#4a3236'] },
  { id: 'modern-black', name: 'Modern Black', tag: 'Tegas dan berkelas', price: 129000,
    desc: 'Latar charcoal dengan aksen emas pucat. Kesan sinematik dan percaya diri.',
    eyebrow: 'Satu tahun lebih hebat', colors: ['#141414', '#d9b98a', '#f4efe8'] },
  { id: 'minimal-sage', name: 'Minimal Sage', tag: 'Tenang dan lapang', price: 99000,
    desc: 'Hijau sage yang menenangkan dengan ruang kosong yang lega dan foto berbingkai lengkung.',
    eyebrow: 'Selamat bertambah usia', colors: ['#eef0e6', '#7d8f6f', '#2f3a2f'] },
];

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];

const samplePhoto = (i, c1, c2) =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="${i % 2 ? 800 : 600}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);

export function sampleData(templateId) {
  const [bg, accent] = getTemplate(templateId).colors;
  return {
    recipient: 'Maya', sender: 'Raka', template: templateId, music: 'happy',
    message: 'Hari ini aku ingin berhenti sejenak dan bilang terima kasih. Terima kasih sudah menjadi rumah yang selalu hangat, dan tawa yang selalu bisa kuandalkan.\n\nSemoga setiap doa baikmu pelan-pelan menemukan jalannya.',
    extras: ['Aku bangga melihat seberapa jauh kamu sudah melangkah.', 'Semoga tahun ini lebih banyak istirahat, lebih banyak tertawa.', 'Kopi pertama bulan depan, aku yang traktir.'],
    photos: [samplePhoto(0, bg, accent), samplePhoto(1, accent, bg), samplePhoto(2, bg, accent), samplePhoto(3, accent, bg)],
  };
}
