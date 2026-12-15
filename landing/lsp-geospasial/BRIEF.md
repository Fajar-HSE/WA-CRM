# Brief

Halaman promosi pelatihan dan sertifikasi kompetensi GIS, empat skema.

| Keputusan | Pilihan                                                                   |
| --------- | ------------------------------------------------------------------------- |
| Lokasi    | Folder statis terpisah, dihosting di Cloudflare Pages                     |
| Audiens   | Perorangan dan instansi                                                   |
| Tindakan  | Satu: formulir pendaftaran (`#daftar`). Semua tombol CTA menuju ke sana   |
| Data form | Pages Function, lalu Google Sheets                                        |
| Grafis    | Digambar dari kode (SVG dan CSS 3D), tanpa foto atau video                |
| Isi       | Hanya data yang diberikan LSP. Tidak ada angka atau klaim yang dikarang   |
| Gerak     | Terukur: animasi masuk dan hitung angka dari scroll-craft, ilustrasi diam |
| Warna     | Tema peta topografi: hijau hutan, kertas peta, air. Satu aksen oranye, khusus tombol CTA |

## Aturan penyusunan (dari pemilik)

- Urutan section: Hero, Trust, Masalah dan Solusi, Tiga Manfaat, Testimoni,
  FAQ, Final CTA. Tidak ada section lain.
- Kerangka PAS. Headline paling banyak 12 kata. Paragraf paling banyak 3 baris.
- Layout bervariasi: terbelah, daftar bernomor, akordeon, blok terpusat.
  Tidak semua section berupa kartu tiga kolom.
- Jarak antar-section paling sedikit 5rem (setara `py-20`).
- Mobile-first. Tanpa gradien neon dan tanpa animasi berat.

## Catatan

Bagian Testimoni dirender hanya bila `scripts/testimoni.mjs` berisi kutipan
nyata. Saat ini kosong, jadi bagian itu tidak tampil.
