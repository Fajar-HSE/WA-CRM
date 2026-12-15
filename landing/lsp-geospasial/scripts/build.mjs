// Mengisi daerah <!--gen:nama-->...<!--/gen:nama--> di site/index.html dari
// scripts/skema.mjs dan scripts/testimoni.mjs. Idempoten: dijalankan berulang
// menghasilkan berkas yang sama.
//   node scripts/build.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { skema, turunan } from './skema.mjs';
import { testimoni } from './testimoni.mjs';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const berkas = join(akar, 'site', 'index.html');

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const { unik, peta, total } = turunan();
const pendekDari = (id) => skema.find((s) => s.id === id).pendek;

// Keterangan "juga di ..." untuk satu unit, dilihat dari skema `idIni`.
function juga(kode, idIni) {
  const di = peta.get(kode).di.filter((x) => x !== idIni);
  if (di.length === 0) return '';
  if (di.length === skema.length - 1) return 'Ada di semua skema';
  return `Juga di ${di.map(pendekDari).join(', ')}`;
}

function baris(kode, judul, idIni) {
  const j = juga(kode, idIni);
  return (
    `<li class="unit">` +
    `<span class="unit__judul">${esc(judul)}</span>` +
    `<span class="unit__kode">${esc(kode)}</span>` +
    (j ? `<span class="unit__juga">${esc(j)}</span>` : '') +
    `</li>`
  );
}

const gen = {};

// Akordeon skema: <details> bawaan browser, jalan tanpa JavaScript.
gen['skema'] = skema
  .map(
    (s, i) =>
      `<details class="skema" id="${s.id}">` +
      `<summary class="skema__kepala">` +
      `<span class="skema__no">${i + 1}</span>` +
      `<span class="skema__nama">${esc(s.nama)}</span>` +
      `<span class="skema__jumlah">${s.units.length} unit</span>` +
      `</summary>` +
      `<div class="skema__badan">` +
      `<p class="skema__lede">${esc(s.lede)}</p>` +
      `<ul class="unit-daftar">` +
      s.units.map(([k, j]) => baris(k, j, s.id)).join('') +
      `</ul>` +
      `<p class="skema__aksi"><a class="tombol" href="#daftar" data-skema="${s.id}">Daftar sekarang</a></p>` +
      `</div></details>`
  )
  .join('');

// Kartu skema: empat pilihan terlihat sekaligus tanpa membuka akordeon.
gen['kartu'] =
  `<ul class="kartu-daftar">` +
  skema
    .map(
      (s, i) =>
        `<li class="kartu">` +
        `<span class="kartu__no">${i + 1}</span>` +
        `<h3 class="kartu__nama">${esc(s.nama)}</h3>` +
        `<p class="kartu__lede">${esc(s.lede)}</p>` +
        `<p class="kartu__jumlah">${s.units.length} unit kompetensi</p>` +
        `<p class="kartu__aksi">` +
        `<a class="tombol tombol--kecil" href="#daftar" data-skema="${s.id}">Pilih skema ini</a>` +
        `<a class="kartu__lihat" href="#${s.id}" data-buka="${s.id}">Lihat unit<span class="sr"> ${esc(s.nama)}</span></a>` +
        `</p></li>`
    )
    .join('') +
  `</ul>`;

// Matriks unit x skema.
gen['matriks'] =
  `<div class="matriks__bungkus"><table class="mx">` +
  `<caption class="sr">Unit kompetensi dan skema yang memuatnya. ${total} unit, ${skema.length} skema.</caption>` +
  `<thead><tr><th scope="col" class="mx__unit">Unit kompetensi</th>` +
  skema
    .map(
      (s) =>
        `<th scope="col" class="mx__skema"><span>${esc(s.pendek)}</span></th>`
    )
    .join('') +
  `</tr></thead><tbody>` +
  unik
    .map(
      (u) =>
        `<tr${u.di.length === skema.length ? ' class="mx__semua"' : ''}>` +
        `<th scope="row" class="mx__unit"><span class="unit__judul">${esc(u.judul)}</span><span class="unit__kode">${esc(u.kode)}</span></th>` +
        skema
          .map((s) =>
            u.di.includes(s.id)
              ? `<td class="mx__ada"><span class="sr">Ya</span></td>`
              : `<td><span class="sr">Tidak</span></td>`
          )
          .join('') +
        `</tr>`
    )
    .join('') +
  `</tbody></table></div>`;

// Opsi <select>.
gen['opsi'] = skema
  .map((s) => `<option value="${s.id}">${esc(s.nama)}</option>`)
  .join('');

// Testimoni: kosong berarti seluruh bagian tidak dirender.
gen['testimoni'] = testimoni.length
  ? `<section class="testimoni" id="testimoni" aria-labelledby="h-testimoni">` +
    `<div class="sc-wrap testimoni__wrap">` +
    `<h2 class="h-bagian" id="h-testimoni">Kata peserta.</h2>` +
    testimoni
      .map(
        (t) =>
          `<figure class="kutip"><blockquote><p>${esc(t.kutipan)}</p></blockquote>` +
          `<figcaption><strong>${esc(t.nama)}</strong>${t.peran ? `, ${esc(t.peran)}` : ''}</figcaption></figure>`
      )
      .join('') +
    `</div></section>`
  : '';

let html = await readFile(berkas, 'utf8');
for (const [nama, isi] of Object.entries(gen)) {
  const re = new RegExp(`(<!--gen:${nama}-->)[\\s\\S]*?(<!--/gen:${nama}-->)`);
  if (!re.test(html))
    throw new Error(`Penanda gen:${nama} tidak ditemukan di index.html`);
  html = html.replace(re, (_, a, b) => `${a}${isi}${b}`);
}
await writeFile(berkas, html);
console.log(
  `ok: ${Object.keys(gen).length} daerah diisi, ${total} unit unik, ${testimoni.length} testimoni.`
);
