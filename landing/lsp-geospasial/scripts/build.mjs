// Mengisi daerah <!--gen:nama-->...<!--/gen:nama--> di site/index.html dari
// scripts/skema.mjs dan scripts/testimoni.mjs. Idempoten: dijalankan berulang
// menghasilkan berkas yang sama.
//   node scripts/build.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { skema, turunan, kontak } from './skema.mjs';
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

// Data terstruktur. FAQPage dibaca dari FAQ yang tampil di halaman, supaya
// isinya selalu sama dengan yang dilihat pengunjung (syarat Google).
const SITUS = `https://${kontak.situs}/`;
const entitas = { '&ldquo;': '"', '&rdquo;': '"', '&amp;': '&', '&nbsp;': ' ' };
const teks = (h) =>
  h
    .replace(/<\/li>/g, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, (e) => entitas[e] ?? e)
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\.\s*\./g, '.')
    .trim();

function faqDari(html) {
  const blok = html.match(
    /<div class="faq__daftar">([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/
  );
  if (!blok) throw new Error('Blok FAQ tidak ditemukan di index.html');
  return [
    ...blok[1].matchAll(
      /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g
    ),
  ].map((m) => ({ q: teks(m[1]), a: teks(m[2]) }));
}

function jsonld(html) {
  const faq = faqDari(html);
  if (faq.length === 0) throw new Error('FAQ kosong');
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITUS}#organisasi`,
        name: 'Indonesian Certification Center',
        alternateName: 'ICC',
        url: SITUS,
        logo: `${SITUS}assets/logo-icc.webp`,
        telephone: `+${kontak.wa}`,
        email: kontak.email,
      },
      {
        '@type': 'WebSite',
        '@id': `${SITUS}#situs`,
        url: SITUS,
        name: 'Sertifikasi dan Pelatihan Kompetensi GIS',
        inLanguage: 'id-ID',
        publisher: { '@id': `${SITUS}#organisasi` },
      },
      {
        '@type': 'WebPage',
        '@id': `${SITUS}#halaman`,
        url: SITUS,
        name: 'Sertifikasi dan Pelatihan Kompetensi GIS | ICC',
        inLanguage: 'id-ID',
        isPartOf: { '@id': `${SITUS}#situs` },
        about: { '@id': `${SITUS}#organisasi` },
        primaryImageOfPage: `${SITUS}assets/og.jpg`,
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITUS}#faq`,
        inLanguage: 'id-ID',
        mainEntity: faq.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };
  const isi = JSON.stringify(data, null, 2)
    .replaceAll('<', '\\u003c')
    .split('\n')
    .map((b) => `      ${b}`)
    .join('\n');
  return `<script type="application/ld+json">\n${isi}\n    </script>`;
}

let html = await readFile(berkas, 'utf8');
gen['jsonld'] = jsonld(html);
for (const [nama, isi] of Object.entries(gen)) {
  const re = new RegExp(`(<!--gen:${nama}-->)[\\s\\S]*?(<!--/gen:${nama}-->)`);
  if (!re.test(html))
    throw new Error(`Penanda gen:${nama} tidak ditemukan di index.html`);
  html = html.replace(re, (_, a, b) => `${a}${isi}${b}`);
}
await writeFile(berkas, html);

// Sitemap dengan lastmod. Tanggal hanya berganti bila isi situs berganti,
// jadi menjalankan build berulang tidak mengubah apa pun.
const jejak = join(akar, 'scripts', 'lastmod.json');
const sidik = createHash('sha256');
for (const f of [
  'index.html',
  'site.css',
  'site.js',
  'scrollcraft.js',
  'scrollcraft.css',
])
  sidik.update(await readFile(join(akar, 'site', f)));
const hash = sidik.digest('hex').slice(0, 16);
let lm = { hash: '', tanggal: '' };
try {
  lm = JSON.parse(await readFile(jejak, 'utf8'));
} catch {}
if (lm.hash !== hash) {
  lm = { hash, tanggal: new Date().toISOString().slice(0, 10) };
  await writeFile(jejak, JSON.stringify(lm, null, 2) + '\n');
}
await writeFile(
  join(akar, 'site', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${SITUS}</loc>\n    <lastmod>${lm.tanggal}</lastmod>\n  </url>\n</urlset>\n`
);
console.log(
  `ok: ${Object.keys(gen).length} daerah diisi, ${total} unit unik, ${testimoni.length} testimoni.`
);
