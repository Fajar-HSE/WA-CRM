// Sumber data skema. Kode dan judul unit disalin apa adanya dari data yang
// diberikan LSP Geospasial. Ubah di sini, lalu jalankan `node scripts/build.mjs`.

export const kontak = {
  wa: '6285328883511', // 0853 2888 3511 dalam format internasional
  waTampil: '0853 2888 3511',
  email: 'dwifajar15@gmail.com',
  situs: 'sertifikasigis.my.id',
};

export const skema = [
  {
    id: 'operator',
    nama: 'Operator Utama',
    pendek: 'Operator',
    lede: 'Untuk Anda yang mengolah data peta: digitalisasi, input data ukur, dan pengaturan sistem koordinat.',
    units: [
      ['J.63OPR00.001.2', 'Menggunakan Perangkat Komputer'],
      [
        'M.71IGN00.098.2',
        'Mengoperasikan Perangkat Lunak Sistem Informasi Geografis',
      ],
      ['M.71IGN00.197.2', 'Membaca Peta'],
      ['M.71IGN00.099.3', 'Mengonversi Data Geospasial Analog menjadi Digital'],
      ['M.71IGN00.100.2', 'Menginput Data Hasil Pengukuran Lapangan'],
      ['M.71IGN00.185.2', 'Melakukan Pemberian Sistem Koordinat Peta'],
      [
        'M.71IGN00.187.2',
        'Melakukan Konversi Antar Format File Penyimpanan Data Geospasial',
      ],
      ['M.71IGN00.188.3', 'Mengedit Data Geospasial'],
      ['M.71IGN00.189.2', 'Melakukan Transformasi Sistem Koordinat'],
    ],
  },
  {
    id: 'teknisi',
    nama: 'Teknisi dan Pemetaan',
    pendek: 'Teknisi',
    lede: 'Untuk Anda yang merapikan data menjadi peta siap pakai: kompilasi, basis data kartografi, dan penyajian.',
    units: [
      [
        'M.71IGN00.098.2',
        'Mengoperasikan Perangkat Lunak Sistem Informasi Geografis',
      ],
      ['M.71IGN00.197.2', 'Membaca Peta'],
      [
        'M.71IGN00.249.2',
        'Melakukan Deteksi Permasalahan Perangkat Lunak dan Perangkat Keras SIG',
      ],
      ['M.71IGN00.103.2', 'Melakukan Kompilasi Data Geospasial'],
      [
        'M.71IGN00.186.2',
        'Mengintegrasikan Data Spasial dengan Data Nonspasial',
      ],
      [
        'M.71IGN00.187.2',
        'Melakukan Konversi Antar Format File Penyimpanan Data Geospasial',
      ],
      ['M.71IGN00.188.3', 'Mengedit Data Geospasial'],
      ['M.71IGN00.255.2', 'Membangun Basis Data Kartografi'],
      [
        'M.71IGN00.261.2',
        'Menyajikan Informasi Geospasial Sesuai Template yang Telah Disiapkan oleh Kartografer',
      ],
    ],
  },
  {
    id: 'analis',
    nama: 'Analis',
    pendek: 'Analis',
    lede: 'Untuk Anda yang merancang basis data spasial dan menjawab pertanyaan lewat analisis SIG.',
    units: [
      ['M.71IGN00.025.1', 'Mengelola Tim Kerja'],
      [
        'M.71IGN00.098.2',
        'Mengoperasikan Perangkat Lunak Sistem Informasi Geografis',
      ],
      ['M.71IGN00.197.2', 'Membaca Peta'],
      ['M.71IGN00.101.3', 'Merancang Basis Data Spasial'],
      ['M.71IGN00.102.3', 'Membuat Basis Data Spasial'],
      ['M.71IGN00.190.3', 'Melakukan Analisis SIG Tingkat Dasar'],
      ['M.71IGN00.191.2', 'Membangun Model SIG Tingkat Dasar'],
      ['M.71IGN00.192.3', 'Melakukan Analisis SIG Tingkat Lanjut'],
      ['M.71IGN00.248.2', 'Mengelola Data Geospasial'],
      ['M.71IGN00.285.2', 'Melakukan Kontrol Kualitas Pekerjaan SIG'],
    ],
  },
  {
    id: 'manajer',
    nama: 'Manajer/Spesialis',
    pendek: 'Manajer',
    lede: 'Untuk Anda yang bertanggung jawab atas pekerjaan geospasial, model SIG lanjut, dan mutu hasilnya.',
    units: [
      ['M.71IGN00.024.2', 'Mengelola Pekerjaan Geospasial'],
      [
        'M.71IGN00.098.2',
        'Mengoperasikan Perangkat Lunak Sistem Informasi Geografis',
      ],
      ['M.71IGN00.197.2', 'Membaca Peta'],
      ['M.71IGN00.192.3', 'Melakukan Analisis SIG Tingkat Lanjut'],
      ['M.71IGN00.193.2', 'Membangun Model SIG Tingkat Lanjut'],
      ['M.71IGN00.248.2', 'Mengelola Data Geospasial'],
      ['M.71IGN00.285.2', 'Melakukan Kontrol Kualitas Pekerjaan SIG'],
    ],
  },
];

// Turunan: dihitung dari data di atas, tidak diketik tangan.
export function turunan() {
  const peta = new Map(); // kode -> { judul, di: [id...] }
  for (const s of skema) {
    for (const [kode, judul] of s.units) {
      if (!peta.has(kode)) peta.set(kode, { kode, judul, di: [] });
      peta.get(kode).di.push(s.id);
    }
  }
  const semua = [...peta.values()];
  const urut = (id) => skema.findIndex((s) => s.id === id);
  semua.sort(
    (a, b) =>
      b.di.length - a.di.length ||
      urut(a.di[0]) - urut(b.di[0]) ||
      a.kode.localeCompare(b.kode)
  );
  return {
    unik: semua,
    total: semua.length,
    diSemua: semua.filter((u) => u.di.length === skema.length),
    peta,
  };
}
