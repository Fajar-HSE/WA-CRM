// node --test landing/lsp-geospasial/test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  onRequestPost,
  onRequest,
  validasi,
  normalisasiWA,
  bersihkan,
} from '../functions/api/daftar.js';

const ENV = {
  SHEETS_WEBHOOK_URL: 'https://script.example/exec',
  SHEETS_TOKEN: 'rahasia',
};
const dasar = {
  jenis: 'perorangan',
  nama: 'Sari Dewi',
  wa: '0812 3456 7890',
  email: '',
  skema: 'analis',
  catatan: '',
};

function minta(
  badan,
  { asal = 'https://sertifikasigis.my.id', tipe = 'application/json' } = {}
) {
  const headers = { 'content-type': tipe };
  if (asal) headers.origin = asal;
  return new Request('https://sertifikasigis.my.id/api/daftar', {
    method: 'POST',
    headers,
    body: typeof badan === 'string' ? badan : JSON.stringify(badan),
  });
}

function pasangFetch(balas) {
  const asli = globalThis.fetch;
  const panggilan = [];
  globalThis.fetch = async (url, init) => {
    panggilan.push({ url, init });
    return balas();
  };
  return { panggilan, pulihkan: () => (globalThis.fetch = asli) };
}
const ok = () => new Response(JSON.stringify({ ok: true }), { status: 200 });

test('normalisasiWA: 08, +62, 62 menjadi 62...', () => {
  assert.equal(normalisasiWA('0812 3456 7890'), '6281234567890');
  assert.equal(normalisasiWA('+62 812-3456-7890'), '6281234567890');
  assert.equal(normalisasiWA('6281234567890'), '6281234567890');
  assert.equal(normalisasiWA('12345'), null);
  assert.equal(normalisasiWA('abc'), null);
});

test('bersihkan: buang karakter kontrol dan potong', () => {
  assert.equal(bersihkan('  a\u0000b\n\nc  ', 10), 'a b c');
  assert.equal(bersihkan('x'.repeat(50), 5), 'xxxxx');
  assert.equal(bersihkan(null, 5), '');
});

test('validasi: perorangan valid', () => {
  const { nilai, galat } = validasi(dasar);
  assert.deepEqual(galat, {});
  assert.equal(nilai.wa, '6281234567890');
  assert.equal(nilai.skema, 'Analis');
  assert.equal(nilai.instansi, '');
});

test('validasi: instansi wajib nama dan jumlah peserta', () => {
  const { galat } = validasi({
    ...dasar,
    jenis: 'instansi',
    instansi: '',
    peserta: '0',
  });
  assert.ok(galat.instansi && galat.peserta);
  const bagus = validasi({
    ...dasar,
    jenis: 'instansi',
    instansi: 'Dinas Tata Ruang',
    peserta: '12',
  });
  assert.deepEqual(bagus.galat, {});
  assert.equal(bagus.nilai.peserta, '12');
});

test('validasi: skema tak dikenal jatuh ke "belum"; kunci prototipe tidak lolos', () => {
  assert.match(
    validasi({ ...dasar, skema: 'ngawur' }).nilai.skema,
    /Belum tahu/
  );
  assert.match(
    validasi({ ...dasar, skema: 'constructor' }).nilai.skema,
    /Belum tahu/
  );
  assert.match(
    validasi({ ...dasar, skema: '__proto__' }).nilai.skema,
    /Belum tahu/
  );
});

test('POST valid diteruskan ke webhook dengan token', async () => {
  const f = pasangFetch(ok);
  try {
    const res = await onRequestPost({ request: minta(dasar), env: ENV });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(f.panggilan.length, 1);
    assert.equal(f.panggilan[0].url, ENV.SHEETS_WEBHOOK_URL);
    const kirim = JSON.parse(f.panggilan[0].init.body);
    assert.equal(kirim.token, 'rahasia');
    assert.equal(kirim.nama, 'Sari Dewi');
    assert.equal(kirim.wa, '6281234567890');
    assert.ok(kirim.waktu);
  } finally {
    f.pulihkan();
  }
});

test('isian tidak valid: 422 dan tidak ada panggilan keluar', async () => {
  const f = pasangFetch(ok);
  try {
    const res = await onRequestPost({
      request: minta({ ...dasar, nama: '', wa: '1' }),
      env: ENV,
    });
    assert.equal(res.status, 422);
    const b = await res.json();
    assert.ok(b.galat.nama && b.galat.wa);
    assert.equal(f.panggilan.length, 0);
  } finally {
    f.pulihkan();
  }
});

test('jebakan bot terisi: pura-pura berhasil tanpa meneruskan', async () => {
  const f = pasangFetch(ok);
  try {
    const res = await onRequestPost({
      request: minta({ ...dasar, website: 'http://spam' }),
      env: ENV,
    });
    assert.equal(res.status, 200);
    assert.equal(f.panggilan.length, 0);
  } finally {
    f.pulihkan();
  }
});

test('asal berbeda ditolak 403', async () => {
  const f = pasangFetch(ok);
  try {
    const res = await onRequestPost({
      request: minta(dasar, { asal: 'https://jahat.example' }),
      env: ENV,
    });
    assert.equal(res.status, 403);
    assert.equal(f.panggilan.length, 0);
  } finally {
    f.pulihkan();
  }
});

test('bukan JSON, badan terlalu besar, JSON bukan objek', async () => {
  assert.equal(
    (
      await onRequestPost({
        request: minta('a=b', { tipe: 'text/plain' }),
        env: ENV,
      })
    ).status,
    415
  );
  assert.equal(
    (await onRequestPost({ request: minta('x'.repeat(9000)), env: ENV }))
      .status,
    413
  );
  assert.equal(
    (await onRequestPost({ request: minta('{rusak'), env: ENV })).status,
    400
  );
  assert.equal(
    (await onRequestPost({ request: minta('[1,2]'), env: ENV })).status,
    400
  );
  assert.equal(
    (await onRequestPost({ request: minta('null'), env: ENV })).status,
    400
  );
});

test('lingkungan belum diatur: 503', async () => {
  const res = await onRequestPost({ request: minta(dasar), env: {} });
  assert.equal(res.status, 503);
});

test('webhook menolak atau gagal: 502 tanpa membocorkan detail', async () => {
  let f = pasangFetch(
    () =>
      new Response(JSON.stringify({ ok: false, pesan: 'token' }), {
        status: 200,
      })
  );
  try {
    const res = await onRequestPost({ request: minta(dasar), env: ENV });
    assert.equal(res.status, 502);
    assert.doesNotMatch(JSON.stringify(await res.json()), /token/);
  } finally {
    f.pulihkan();
  }
  f = pasangFetch(() => {
    throw new Error('jaringan putus');
  });
  try {
    assert.equal(
      (await onRequestPost({ request: minta(dasar), env: ENV })).status,
      502
    );
  } finally {
    f.pulihkan();
  }
});

test('metode selain POST: 405', async () => {
  const res = onRequest();
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
});
