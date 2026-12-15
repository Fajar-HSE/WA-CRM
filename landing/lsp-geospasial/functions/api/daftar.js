// Cloudflare Pages Function: POST /api/daftar
// Memvalidasi isian formulir lalu meneruskannya ke webhook Google Apps Script
// (yang menulis ke Google Sheets dan, bila diatur, mengirim email).
//
// Variabel lingkungan (Cloudflare Pages > Settings > Variables and Secrets):
//   SHEETS_WEBHOOK_URL  URL web app Apps Script (berakhiran /exec)
//   SHEETS_TOKEN        token rahasia, sama dengan properti TOKEN di Apps Script

const MAKS_BADAN = 8 * 1024;
const SKEMA = {
  belum: 'Belum tahu, minta dibantu memilih',
  operator: 'Operator Utama',
  teknisi: 'Teknisi dan Pemetaan',
  analis: 'Analis',
  manajer: 'Manajer/Spesialis',
};

const json = (badan, status = 200, tambahan = {}) =>
  new Response(JSON.stringify(badan), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...tambahan,
    },
  });

// Buang karakter kontrol, rapatkan spasi, potong panjangnya.
export function bersihkan(nilai, maks) {
  return String(nilai ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maks);
}

// 0812..., +62812..., 62812... -> 62812...
export function normalisasiWA(mentah) {
  const digit = String(mentah ?? '').replace(/[\s().-]/g, '');
  if (!/^(\+?62|0)\d{8,13}$/.test(digit)) return null;
  const angka = digit.replace(/^\+/, '');
  return angka.startsWith('0') ? `62${angka.slice(1)}` : angka;
}

export function validasi(d) {
  const galat = {};
  const jenis = d.jenis === 'instansi' ? 'instansi' : 'perorangan';
  const nama = bersihkan(d.nama, 120);
  if (nama.length < 2) galat.nama = 'Tulis nama lengkap Anda.';

  const wa = normalisasiWA(d.wa);
  if (!wa) galat.wa = 'Tulis nomor WhatsApp yang aktif.';

  const email = bersihkan(d.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    galat.email = 'Format email belum sesuai.';

  const skema = Object.hasOwn(SKEMA, d.skema) ? d.skema : 'belum';

  let instansi = '';
  let peserta = '';
  if (jenis === 'instansi') {
    instansi = bersihkan(d.instansi, 160);
    if (instansi.length < 2) galat.instansi = 'Tulis nama instansi.';
    const n = Number(d.peserta);
    if (!Number.isInteger(n) || n < 1 || n > 999)
      galat.peserta = 'Isi jumlah peserta, 1 sampai 999.';
    else peserta = String(n);
  }

  const nilai = {
    jenis,
    nama,
    instansi,
    peserta,
    wa,
    email,
    skema: SKEMA[skema],
    catatan: bersihkan(d.catatan, 600),
  };
  return { nilai, galat };
}

// Pastikan permintaan berasal dari halaman ini sendiri.
function asalSama(request) {
  const asal = request.headers.get('origin');
  if (!asal) return true; // klien non-peramban; token di sisi Apps Script tetap melindungi
  try {
    return new URL(asal).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env }) {
  if (!asalSama(request))
    return json({ ok: false, pesan: 'Asal permintaan tidak dikenali.' }, 403);
  if (
    !(request.headers.get('content-type') || '').includes('application/json')
  ) {
    return json({ ok: false, pesan: 'Format permintaan tidak didukung.' }, 415);
  }

  const teks = await request.text();
  if (teks.length > MAKS_BADAN)
    return json({ ok: false, pesan: 'Permintaan terlalu besar.' }, 413);

  let data;
  try {
    data = JSON.parse(teks);
  } catch {
    return json({ ok: false, pesan: 'Isi permintaan bukan JSON.' }, 400);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return json({ ok: false, pesan: 'Isi permintaan tidak sesuai.' }, 400);
  }

  // Jebakan bot: kolom ini tersembunyi untuk manusia. Pura-pura berhasil.
  if (bersihkan(data.website, 50)) return json({ ok: true });

  const { nilai, galat } = validasi(data);
  if (Object.keys(galat).length) return json({ ok: false, galat }, 422);

  if (!env.SHEETS_WEBHOOK_URL || !env.SHEETS_TOKEN) {
    console.error('daftar: SHEETS_WEBHOOK_URL atau SHEETS_TOKEN belum diatur');
    return json(
      { ok: false, pesan: 'Penerima formulir belum dikonfigurasi.' },
      503
    );
  }

  try {
    const res = await fetch(env.SHEETS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        token: env.SHEETS_TOKEN,
        ...nilai,
        waktu: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const hasil = await res.json().catch(() => null);
    if (!res.ok || !hasil || hasil.ok !== true) {
      console.error(
        'daftar: webhook menolak',
        res.status,
        hasil && hasil.pesan
      );
      return json({ ok: false, pesan: 'Data belum tersimpan.' }, 502);
    }
  } catch (e) {
    console.error('daftar: webhook gagal', e && e.name);
    return json({ ok: false, pesan: 'Data belum tersimpan.' }, 502);
  }
  return json({ ok: true });
}

export function onRequest() {
  return json({ ok: false, pesan: 'Gunakan POST.' }, 405, { allow: 'POST' });
}
