# Brief

Halaman promosi pelatihan dan sertifikasi kompetensi GIS, empat skema.
Dibangun dengan skill scroll-craft (engine di `site/scrollcraft.*`, tidak diubah).

| Keputusan | Pilihan                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| Lokasi    | Folder statis terpisah, dihosting di Cloudflare Pages                                    |
| Audiens   | Perorangan dan instansi                                                                  |
| Tindakan  | Satu: formulir pendaftaran (`#daftar`). Semua tombol CTA menuju ke sana                  |
| Data form | Pages Function, lalu Google Sheets                                                       |
| Grafis    | Foto kegiatan dari pemilik, garis kontur dan lembar peta digambar dari kode              |
| Isi       | Hanya data yang diberikan pemilik. Tidak ada angka atau klaim yang dikarang              |
| Warna     | Tema peta topografi: hijau hutan, kertas peta, air. Satu aksen oranye, khusus tombol CTA |
| Logo      | ICC (Indonesian Certification Center)                                                    |

## Aturan penyusunan (dari pemilik)

- Urutan section: Hero, Trust, Masalah dan Solusi, Tiga Manfaat, Testimoni,
  FAQ, Final CTA. Tidak ada section lain.
- Kerangka PAS. Headline paling banyak 12 kata. Paragraf paling banyak 3 baris.
- Layout bervariasi. Tidak semua section berupa kartu tiga kolom.
- Jarak antar-section paling sedikit 5rem (setara `py-20`).
- Mobile-first. Tanpa gradien neon dan tanpa animasi berat.
- Latar jangan hanya hijau polos: foto dan kertas peta dipakai bergantian.

## Scroll-craft

**Grammar: 2.1 Filmic one-shot, versi foto.** Satu argumen lurus, satu tombol,
bilah atas hanya logo dan CTA. Dunianya adalah ruang uji yang nyata (empat foto
dari pemilik), bukan video.

Kenapa tujuh lainnya kalah:

- 2.2 Chaptered editorial melarang media di bawah teks. Pemilik minta foto
  sebagai latar.
- 2.3 Live surface untuk perangkat lunak dengan demo hidup. Tidak ada demo.
- 2.4 Continuous world butuh video penerbangan dan melarang batas section.
  Urutan section sudah dikunci pemilik, dan kami hanya punya foto diam.
- 2.5 Typographic poster melarang latar foto.
- 2.6 Gallery/catalog melarang satu klaim hero dan act berbentuk argumen. Halaman
  ini satu argumen (masalah, solusi, daftar), bukan etalase.
- 2.7 Split stage melarang foto penuh sebelum resolusi dan teks di tengah.
- 2.8 Rhythmic cutlist untuk merek berenergi tinggi dan melarang act lebih dari
  sekitar 1,4 tinggi layar. Puncak halaman ini butuh act 1,8.

**Kurva rasa** (satu baris per act):

1. Hero: dikenali. Foto orang sungguhan di depan spanduk skema, kontur bergerak
   pelan di belakang.
2. Trust: tertata. Empat lembar peta merenggang, angka terhitung sekali.
3. Masalah dan Solusi: lega. Foto bersama terbuka dari kiri sebagai bukti, lalu
   empat kartu skema, lalu unit per skema di akordeon yang tertutup.
4. Tiga Manfaat (puncak): tenang. Layar tertahan di meja uji, tiga alasan datang
   satu per satu.
5. FAQ: hening. Sengaja tanpa gerak.
6. Final CTA: yakin. Foto kelas yang digelapkan, panel formulir pendek (nama, WhatsApp, skema), tombol.

**Puncak**: Tiga Manfaat, act terpanjang (1,8 tinggi layar; semula 2,6, dipendekkan karena terlalu lama menahan layar). Di sini calon
peserta melihat meja uji yang sebenarnya, dan tiga alasan muncul di sampingnya.

**Kalimat "tell-someone"**: "Ini situs sertifikasi GIS yang memperlihatkan meja
ujinya, dan empat lembar petanya merenggang jadi empat skema."

**Hening yang disengaja**: FAQ tidak bergerak.

**Gerak khas**: _lembar peta yang merenggang._ Empat lembar (satu per skema)
menumpuk rapat saat section Trust baru muncul, lalu merenggang sesuai
`--sc-p` sampai section berada di tengah layar. Jaraknya dihitung CSS dari
`--sc-p`, bukan parameter perangkat.

**Papan skor perangkat** (tidak ada yang sama dua kali berturut-turut):

| Act            | Perangkat                                                                       |
| -------------- | ------------------------------------------------------------------------------- |
| Hero           | `parallax` tiga bidang (kontur jauh, foto, kontur putih dekat), `magnet` di CTA |
| Trust          | `count` + `in` + gerak khas (lembar merenggang, `--sc-p`)                       |
| Masalah-Solusi | `reveal` (foto terbuka dari kiri) + `in`                                        |
| Tiga Manfaat   | `pin` + `cue` bergantian, `parallax` pada foto                                  |
| FAQ            | tanpa gerak                                                                     |
| Final CTA      | `spotlight` + `parallax` pada foto latar                                        |

Lima keluarga perangkat. Scrim hanya di sisi tempat teks berada. Gerak hanya
`transform` dan `opacity`. Gerak kurang: lembar terbuka, angka langsung final,
parallax dan reveal dimatikan; tiga alasan tetap muncul bergantian lewat opacity.

**Sidik jari** (lihat `FINGERPRINTS.md` milik skill): grammar 2.1, bilah atas
logo+CTA, hero parallax tiga bidang, urutan flow-flow-flow-pin-flow (8,5 tinggi
layar), penutup foto + panel formulir, gerak khas lembar peta merenggang.

## Catatan

Bagian Testimoni dirender hanya bila `scripts/testimoni.mjs` berisi kutipan
nyata. Saat ini kosong, jadi bagian itu tidak tampil.
