// Membuat garis kontur topografi dari medan buatan (marching squares).
// Hasil: site/assets/kontur.svg (hijau hutan) dan kontur-putih.svg (putih).
// Jalankan: node scripts/kontur.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const akar = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'site',
  'assets'
);

const W = 1200;
const H = 800;
const SEL = 12; // ukuran sel grid, piksel viewBox
const NX = Math.ceil(W / SEL);
const NY = Math.ceil(H / SEL);

// Bukit: pusat x, y, jari-jari, tinggi.
const bukit = [
  [260, 240, 250, 1.0],
  [780, 520, 300, 0.85],
  [1060, 170, 170, 0.6],
  [520, 700, 160, 0.45],
];
function medan(x, y) {
  let v = 0;
  for (const [cx, cy, r, h] of bukit) {
    const d2 = (x - cx) ** 2 + (y - cy) ** 2;
    v += h * Math.exp(-d2 / (2 * r * r));
  }
  v += 0.06 * Math.sin(x / 90 + 1.3) * Math.cos(y / 70);
  v += 0.04 * Math.sin((x + y) / 55);
  return v;
}

const grid = [];
for (let j = 0; j <= NY; j++) {
  const baris = [];
  for (let i = 0; i <= NX; i++) baris.push(medan(i * SEL, j * SEL));
  grid.push(baris);
}

function kontur(level) {
  // Segmen antar titik di sisi sel. Kunci sisi: "h:i:j" (horizontal) atau "v:i:j".
  const titik = new Map();
  const segmen = [];
  const sisi = (jenis, i, j, a, b, xa, ya, xb, yb) => {
    const k = `${jenis}:${i}:${j}`;
    if (!titik.has(k)) {
      const t = (level - a) / (b - a);
      titik.set(k, [xa + (xb - xa) * t, ya + (yb - ya) * t]);
    }
    return k;
  };
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const a = grid[j][i];
      const b = grid[j][i + 1];
      const c = grid[j + 1][i + 1];
      const d = grid[j + 1][i];
      const x0 = i * SEL;
      const y0 = j * SEL;
      const x1 = x0 + SEL;
      const y1 = y0 + SEL;
      const kode =
        (a > level ? 8 : 0) |
        (b > level ? 4 : 0) |
        (c > level ? 2 : 0) |
        (d > level ? 1 : 0);
      if (kode === 0 || kode === 15) continue;
      const atas = () => sisi('h', i, j, a, b, x0, y0, x1, y0);
      const kanan = () => sisi('v', i + 1, j, b, c, x1, y0, x1, y1);
      const bawah = () => sisi('h', i, j + 1, d, c, x0, y1, x1, y1);
      const kiri = () => sisi('v', i, j, a, d, x0, y0, x0, y1);
      const tambah = (p, q) => segmen.push([p(), q()]);
      switch (kode) {
        case 1:
        case 14:
          tambah(kiri, bawah);
          break;
        case 2:
        case 13:
          tambah(bawah, kanan);
          break;
        case 3:
        case 12:
          tambah(kiri, kanan);
          break;
        case 4:
        case 11:
          tambah(atas, kanan);
          break;
        case 6:
        case 9:
          tambah(atas, bawah);
          break;
        case 7:
        case 8:
          tambah(kiri, atas);
          break;
        case 5:
          tambah(kiri, atas);
          tambah(bawah, kanan);
          break;
        case 10:
          tambah(atas, kanan);
          tambah(kiri, bawah);
          break;
      }
    }
  }
  // Rangkai segmen menjadi garis panjang.
  const tetangga = new Map();
  for (const [p, q] of segmen) {
    if (!tetangga.has(p)) tetangga.set(p, []);
    if (!tetangga.has(q)) tetangga.set(q, []);
    tetangga.get(p).push(q);
    tetangga.get(q).push(p);
  }
  const pakai = new Set();
  const kunciSegmen = (p, q) => (p < q ? `${p}|${q}` : `${q}|${p}`);
  const garis = [];
  const jalan = (awal) => {
    const hasil = [awal];
    let sekarang = awal;
    for (;;) {
      const lanjut = (tetangga.get(sekarang) || []).find(
        (n) => !pakai.has(kunciSegmen(sekarang, n))
      );
      if (!lanjut) break;
      pakai.add(kunciSegmen(sekarang, lanjut));
      hasil.push(lanjut);
      sekarang = lanjut;
      if (sekarang === awal) break;
    }
    return hasil;
  };
  // Mulai dari ujung terbuka dulu, lalu sisanya (lingkaran tertutup).
  for (const [k, n] of tetangga) {
    if (n.length === 1) {
      const j = jalan(k);
      if (j.length > 2) garis.push(j);
    }
  }
  for (const k of tetangga.keys()) {
    const j = jalan(k);
    if (j.length > 2) garis.push(j);
  }
  return garis.map((g) => g.map((k) => titik.get(k)));
}

function haluskan(pts) {
  // Satu putaran Chaikin supaya sudut grid tidak terlihat.
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    out.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25]);
    out.push([x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const r1 = (n) => Math.round(n * 10) / 10;
function path(pts) {
  return 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L');
}

function svg(warna) {
  let biasa = '';
  let indeks = '';
  const levels = [];
  for (let l = 0.1; l < 1.4; l += 0.075) levels.push(l);
  levels.forEach((lv, n) => {
    const d = kontur(lv)
      .map((g) => path(haluskan(g)))
      .join('');
    if (!d) return;
    if (n % 4 === 0) indeks += d;
    else biasa += d;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" fill="none" stroke="${warna}" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${biasa}" stroke-width="1.1"/>` +
    `<path d="${indeks}" stroke-width="2.2"/>` +
    `</svg>\n`
  );
}

writeFileSync(join(akar, 'kontur.svg'), svg('#123f2f'));
writeFileSync(join(akar, 'kontur-putih.svg'), svg('#ffffff'));
console.log('ok: kontur.svg dan kontur-putih.svg dibuat.');
