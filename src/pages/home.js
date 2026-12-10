import { TEMPLATES } from '../templates.js';
import { tplCard } from './templates.js';
import { appUrl } from '../paths.js'

const features = [
  ['Desain yang terasa mahal', 'Tipografi serif, palet hangat, dan animasi halus. Penerima langsung merasa dispesialkan.'],
  ['Pesan, foto, dan musik', 'Tulis ucapan utama, tambahkan pesan kecil, unggah beberapa foto, lalu pilih musik latar.'],
  ['Jadi dalam hitungan menit', 'Isi form sekali, lihat hasilnya langsung, dan website aktif setelah pembayaran terverifikasi.'],
  ['Satu tautan untuk dibagikan', 'Kirim lewat WhatsApp atau pesan apa pun. Dibuka dengan nyaman di ponsel.'],
];
const steps = [
  ['Pilih template', 'Bandingkan empat gaya dan coba preview-nya.'],
  ['Isi ucapan', 'Nama, pesan, foto, dan musik. Hasilnya tampil langsung di samping form.'],
  ['Bayar lewat transfer atau QRIS', 'Unggah bukti bayar, admin memverifikasinya.'],
  ['Bagikan tautan', 'Website aktif di alamat /b/nama-penerima.'],
];

export const homePage = () => ({
  html: `
<section class="hero container">
  <div class="hero-copy">
    <p class="kicker">Hadiah digital yang personal</p>
    <h1>Ucapan ulang tahun yang pantas dikenang lebih dari satu hari.</h1>
    <p class="lead">Rangkai pesan, foto, dan musik menjadi satu website yang indah, lalu kirim lewat satu tautan.</p>
    <div class="row"><a class="btn btn-primary" href="${import.meta.env.BASE_URL}create">Buat website ucapan</a><a class="btn btn-ghost" href="${import.meta.env.BASE_URL}b/contoh">Lihat contoh nyata</a></div>
  </div>
  <div class="hero-art" aria-hidden="true">
    <div class="phone"><div class="phone-in">
      <small>Dengan segenap hati</small><h3>Selamat Ulang Tahun,<br><em>Maya</em></h3>
      <p>Terima kasih sudah menjadi rumah yang selalu hangat.</p>
      <div class="mini-photos"><i></i><i></i><i></i></div></div></div>
    <span class="orb o1"></span><span class="orb o2"></span>
  </div>
</section>

<section class="section" id="keunggulan"><div class="container">
  <div class="head"><h2>Dibuat untuk satu orang, dengan sepenuh perhatian</h2></div>
  <div class="grid-4">${features.map(([t, d]) => `<div class="feat"><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
</div></section>

<section class="section alt" id="cara-kerja"><div class="container">
  <div class="head"><h2>Cara kerja</h2><p class="lead">Empat langkah dari ide sampai tautan siap dikirim.</p></div>
  <ol class="steps">${steps.map(([t, d], i) => `<li><span class="num">${i + 1}</span><h3>${t}</h3><p class="muted">${d}</p></li>`).join('')}</ol>
</div></section>

<section class="section" id="template"><div class="container">
  <div class="head"><h2>Empat template, satu suasana untuk setiap orang</h2></div>
  <div class="grid-2">${TEMPLATES.map(tplCard).join('')}</div>
</div></section>

<section class="container"><div class="cta">
  <h2>Siapa yang ulang tahun berikutnya?</h2>
  <p>Mulai dari template, selesai sebelum kuenya dipotong.</p>
  <a class="btn btn-rose" href="${import.meta.env.BASE_URL}create">Mulai membuat</a>
</div></section>`,
});
