# Landing page sertifikasi GIS (ICC)

Halaman statis untuk sertifikasi kompetensi GIS (empat skema). Tanpa langkah
build. Dihosting di Cloudflare Pages; formulir pendaftaran lewat satu Pages
Function yang meneruskan data ke Google Sheets.

Urutan section (aturan penyusunan): Hero, Trust, Masalah dan Solusi, Tiga
Manfaat, Testimoni, FAQ, Final CTA. Semua tombol CTA menuju `#daftar`.

## Struktur

```
site/                 yang diterbitkan (output directory)
  index.html          markup; daerah <!--gen:...--> diisi build.mjs
  site.css, site.js   gaya dan kode halaman
  scrollcraft.*       engine animasi masuk, dipakai apa adanya
  _headers            header keamanan + CSP ketat
  assets/             logo ICC, foto, kontur, favicon, font, og.jpg
functions/api/daftar.js   Pages Function: validasi lalu teruskan ke Sheets
apps-script.gs        kode Google Apps Script (tempel di Google Sheets)
scripts/skema.mjs     data skema dan unit (sumber tunggal)
scripts/testimoni.mjs data testimoni (kosong = bagian tidak tampil)
scripts/build.mjs     mengisi daerah gen di index.html, membuat JSON-LD (FAQPage dibaca
                      dari FAQ di halaman) dan sitemap.xml dengan lastmod
scripts/lastmod.json  sidik isi situs dan tanggal ubah terakhir untuk lastmod
scripts/kontur.mjs    membuat assets/kontur*.svg (garis kontur dari medan buatan)
test/daftar.test.mjs  tes Pages Function
```

## Jalankan lokal

```bash
node scripts/build.mjs            # setelah mengubah skema.mjs / testimoni.mjs
npx serve site                    # atau server statis apa pun
node --test test/daftar.test.mjs  # tes fungsi formulir
```

Ubah data skema atau testimoni hanya di `scripts/`, lalu jalankan `build.mjs`.
Jangan edit isi di antara penanda `<!--gen:...-->` secara manual.

## Deploy ke Cloudflare Pages

1. Cloudflare Dashboard, Workers & Pages, Create, Pages, hubungkan repo
   `fajar-hse/wa-crm`.
2. Root directory: `landing/lsp-geospasial`. Build command: kosongkan.
   Build output directory: `site`.
3. Siapkan penampung data (langkah berikut), lalu isi dua variabel di
   Settings, Variables and Secrets (jenis Secret):
   - `SHEETS_WEBHOOK_URL`: URL web app Apps Script.
   - `SHEETS_TOKEN`: string acak panjang, sama dengan Script Property `TOKEN`.
4. Custom domains: tambahkan `sertifikasigis.my.id`.

### Google Sheets

1. Buat Google Sheet baru. Extensions, Apps Script, tempel isi `apps-script.gs`.
2. Project Settings, Script Properties: tambah `TOKEN` dengan nilai yang sama
   dengan `SHEETS_TOKEN`.
3. Deploy, New deployment, tipe Web app. Execute as: Me. Who has access:
   Anyone. Salin URL-nya ke `SHEETS_WEBHOOK_URL`.
4. Opsional: isi `EMAIL_PEMBERITAHUAN` di skrip untuk email tiap pendaftar baru.

Tanpa dua variabel itu, formulir menjawab 503 dan halaman menampilkan tautan
WhatsApp sebagai cadangan.

## Yang perlu Anda isi atau konfirmasi

Halaman ini tidak memuat angka, klaim, atau kutipan yang belum Anda berikan.

- **Testimoni**: bagian ini tidak tampil sampai `scripts/testimoni.mjs` berisi
  kutipan nyata yang disetujui orangnya, lalu jalankan `build.mjs`.
- **Biaya, jadwal, durasi, syarat peserta, lokasi**: belum ada di halaman.
  FAQ saat ini menjawab "belum tercantum, tulis di formulir".
- **Status lisensi LSP (BNSP)**: tidak diklaim di mana pun. Tambahkan bila
  ingin dicantumkan, lengkap dengan nomornya.
- **Janji tindak lanjut**: teks "Tim kami menghubungi Anda lewat WhatsApp"
  perlu Anda pastikan bisa ditepati.
- **Jawaban FAQ "Belum tahu, tolong bantu pilih"**: berarti tim bersedia
  membantu memilih skema.
- **Kebijakan mengikuti lebih dari satu skema** dan **pengakuan unit antar
  skema**: sengaja tidak disebut.
- **Foto**: empat foto kegiatan (`assets/foto-*.webp`) dipakai di hero,
  Masalah dan Solusi, Tiga Manfaat, dan Final CTA. Keterangan dan teks alt
  hanya menggambarkan yang terlihat. Pastikan semua orang di foto setuju
  fotonya dipajang. Foto kelas (Final CTA) dan foto bersama (Masalah dan
  Solusi) hanya berukuran 1079 px; foto asli beresolusi lebih tinggi akan
  membuat tampilan lebih tajam.
  Spanduk di foto menyebut tahun berbeda dari slide (2026 dan 2025); halaman
  tidak mencantumkan tanggal.
- **Nama penyelenggara**: ICC (Indonesian Certification Center), sesuai logo.
  Nomor WhatsApp dan email di kolofon adalah data yang Anda berikan; pastikan
  masih milik ICC.
- **Logo dan warna**: logo ICC (latar transparan), warna bertema peta
  topografi (hijau hutan `#123F2F`, kertas peta `#EDF0E1`, air `#1F7A84`
  hanya di ilustrasi, aksen oranye `#FF8A1F` khusus tombol). Ubah di `:root`
  `site.css`.
- **Alamat kantor**: belum ada.
