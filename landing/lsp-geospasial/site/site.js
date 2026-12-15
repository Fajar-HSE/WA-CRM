/* Kode halaman: ilustrasi tumpukan lembar peta (merenggang lewat --sc-p),
   pra-pilih skema dari tombol, dan formulir. Engine scrollcraft.js tidak
   diubah; di sini hanya dipasang untuk animasi masuk dan hitung angka. */
(() => {
  'use strict';

  const WA = '6285328883511';
  const NAMA_SKEMA = {
    operator: 'Operator Utama',
    teknisi: 'Teknisi dan Pemetaan',
    analis: 'Analis',
    manajer: 'Manajer/Spesialis',
  };
  const ONE = (s, r = document) => r.querySelector(s);
  const ALL = (s, r = document) => [...r.querySelectorAll(s)];

  // Engine scroll-craft membaca atribut data-sc-* dari markup.
  if (window.ScrollCraft) window.ScrollCraft.mount(document.body);

  /* ------------------------------------------------------------------ *
   * 1. Gambar lapisan peta. Skematis, dibangkitkan dari benih tetap,   *
   *    jadi hasilnya sama di setiap muat ulang. Bukan data wilayah.    *
   * ------------------------------------------------------------------ */
  const W = 400;
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const pt = (p) => `${f(p[0])},${f(p[1])}`;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function bangkitkanNoise(seed) {
    const r = rng(seed);
    const N = 6;
    const g = Array.from({ length: N + 1 }, () =>
      Array.from({ length: N + 1 }, r)
    );
    const s = (t) => t * t * (3 - 2 * t);
    return (u, v) => {
      const x = u * N;
      const y = v * N;
      const xi = Math.min(N - 1, Math.floor(x));
      const yi = Math.min(N - 1, Math.floor(y));
      const fx = x - xi;
      const fy = y - yi;
      const atas = g[yi][xi] + (g[yi][xi + 1] - g[yi][xi]) * s(fx);
      const bawah = g[yi + 1][xi] + (g[yi + 1][xi + 1] - g[yi + 1][xi]) * s(fx);
      return atas + (bawah - atas) * s(fy);
    };
  }
  // Kurva tertutup mulus lewat titik tengah (Q).
  function halus(p) {
    const n = p.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = `M${pt(mid(p[n - 1], p[0]))}`;
    for (let i = 0; i < n; i++)
      d += `Q${pt(p[i])} ${pt(mid(p[i], p[(i + 1) % n]))}`;
    return d + 'Z';
  }
  function bentuk(cx, cy, r, seed, amp, titik) {
    const R = rng(seed);
    const fase = R() * Math.PI * 2;
    const arr = [];
    for (let i = 0; i < titik; i++) {
      const a = (i / titik) * Math.PI * 2;
      const rr =
        r * (1 + amp * (Math.sin(a * 3 + fase) * 0.5 + (R() - 0.5) * 0.5));
      arr.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    return arr;
  }

  // Lapisan 1 (Operator): raster dan kisi koordinat.
  function lapis1() {
    const n = bangkitkanNoise(11);
    const C = 16;
    const s = W / C;
    const p = ['<g shape-rendering="crispEdges">'];
    for (let y = 0; y < C; y++) {
      for (let x = 0; x < C; x++) {
        const v = n((x + 0.5) / C, (y + 0.5) / C);
        p.push(
          `<rect class="g-raster" x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill-opacity="${(0.03 + v * v * 0.34).toFixed(2)}"/>`
        );
      }
    }
    p.push('</g>');
    for (let i = 0; i <= 8; i++) {
      const k = i * 50;
      p.push(`<path class="g-kisi" d="M${k},0V${W}M0,${k}H${W}"/>`);
    }
    for (const [x, y] of [
      [50, 50],
      [350, 50],
      [50, 350],
      [350, 350],
    ]) {
      p.push(
        `<path class="g-tanda" d="M${x - 10},${y}H${x + 10}M${x},${y - 10}V${y + 10}"/>`
      );
    }
    return p.join('');
  }

  // Lapisan 2 (Teknisi): bidang, jalan, sungai, titik.
  function lapis2() {
    const r = rng(23);
    const P = [];
    for (let y = 0; y < 5; y++) {
      P[y] = [];
      for (let x = 0; x < 5; x++)
        P[y][x] = [
          40 + x * 80 + (r() - 0.5) * 30,
          40 + y * 80 + (r() - 0.5) * 30,
        ];
    }
    const p = [];
    p.push(
      '<path class="g-sungai" stroke-width="16" d="M-10,236C96,268 140,172 262,214S360,304 410,262"/>'
    );
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (r() < 0.22) continue;
        p.push(
          `<polygon class="g-bidang" points="${[P[y][x], P[y][x + 1], P[y + 1][x + 1], P[y + 1][x]].map(pt).join(' ')}"/>`
        );
      }
    }
    const jalan = [
      ['M-10,120C110,80 190,200 410,170', 3.6],
      ['M120,-10C150,120 250,230 230,410', 3.6],
      ['M-10,332Q160,298 410,362', 2],
    ];
    for (const [d, w] of jalan)
      p.push(`<path class="g-selubung" stroke-width="${w + 6}" d="${d}"/>`);
    for (const [d, w] of jalan)
      p.push(`<path class="g-garis" stroke-width="${w}" d="${d}"/>`);
    for (let i = 0; i < 9; i++)
      p.push(
        `<circle class="g-titik" cx="${f(30 + r() * 340)}" cy="${f(30 + r() * 340)}" r="4"/>`
      );
    return p.join('');
  }

  // Lapisan 3 (Analis): zona hasil analisis dan jalur.
  function lapis3() {
    const pusat = [
      [118, 128],
      [276, 150],
      [204, 292],
    ];
    const p = [];
    pusat.forEach(([cx, cy], i) => {
      [
        [62, 0.1],
        [44, 0.17],
        [26, 0.26],
      ].forEach(([r, op], k) => {
        p.push(
          `<path class="g-zona" fill-opacity="${op}" stroke-opacity="0.75" stroke-width="1.4" d="${halus(bentuk(cx, cy, r, 100 + i * 7 + k, 0.32, 22))}"/>`
        );
      });
    });
    p.push(
      `<path class="g-putus" d="M${pt(pusat[0])}L${pt(pusat[2])}L${pt(pusat[1])}"/>`
    );
    pusat.forEach(([cx, cy]) => {
      p.push(
        `<circle cx="${cx}" cy="${cy}" r="8" fill="#fff" stroke="#123f2f" stroke-width="2"/><circle class="g-titik" cx="${cx}" cy="${cy}" r="3.6"/>`
      );
    });
    return p.join('');
  }

  // Lapisan 4 (Manajer): area terpilih, tanda periksa, bingkai mutu.
  function lapis4() {
    const p = [];
    p.push('<rect class="g-putus" x="22" y="22" width="356" height="356"/>');
    const area = [
      [132, 148, 54, 61],
      [272, 262, 62, 73],
    ];
    area.forEach(([cx, cy, r, seed]) => {
      p.push(
        `<polygon class="g-pilih" points="${bentuk(cx, cy, r, seed, 0.42, 9).map(pt).join(' ')}"/>`
      );
      p.push(
        `<g transform="translate(${cx} ${cy})"><circle class="g-cek" r="15"/><path class="g-cekgaris" d="M-7,0.5L-2,5.5L7.5,-5"/></g>`
      );
    });
    for (const [x, y, dx, dy] of [
      [22, 22, 1, 1],
      [378, 22, -1, 1],
      [22, 378, 1, -1],
      [378, 378, -1, -1],
    ]) {
      p.push(
        `<path class="g-sudut" d="M${x},${y + dy * 30}V${y}H${x + dx * 30}"/>`
      );
    }
    return p.join('');
  }

  const LAPIS = [lapis1, lapis2, lapis3, lapis4];
  // Nama di tepi depan tiap lembar. Lembar bawah menampakkan tepinya saat
  // tumpukan merenggang, jadi keempat nama terbaca berurutan dari atas.
  const LABEL = ['OPERATOR', 'TEKNISI', 'ANALIS', 'MANAJER'];

  function bangunTumpukan(host) {
    const badan = document.createElement('div');
    badan.className = 'tumpuk__badan';
    LAPIS.forEach((gambar, i) => {
      const el = document.createElement('div');
      el.className = 'lapis';
      el.style.setProperty('--i', i);
      el.innerHTML =
        '<div class="lapis__alas"></div>' +
        `<svg class="lapis__svg" viewBox="0 0 ${W} ${W}" aria-hidden="true" focusable="false">${gambar()}<text class="g-label" x="66" y="364">${i + 1} ${LABEL[i]}</text></svg>`;
      badan.append(el);
    });
    host.replaceChildren(badan);
  }
  const hostTumpuk = ONE('[data-tumpuk]');
  if (hostTumpuk) bangunTumpukan(hostTumpuk);

  /* ------------------------------------------------------------------ *
   * 2. Tombol skema memilih skema di formulir; tautan WhatsApp cadangan *
   * ------------------------------------------------------------------ */
  const pilihSkema = ONE('#pilih-skema');

  function linkWA(idSkema) {
    const nama = NAMA_SKEMA[idSkema];
    const teks = nama
      ? `Halo ICC, saya ingin bertanya tentang skema ${nama}.`
      : 'Halo ICC, saya ingin bertanya tentang skema sertifikasi GIS.';
    return `https://wa.me/${WA}?text=${encodeURIComponent(teks)}`;
  }

  /* Kartu skema: "Lihat unit" membuka akordeon yang sesuai lalu menggulir. */
  ALL('a[data-buka]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const d = document.getElementById(a.dataset.buka);
      if (!d) return;
      e.preventDefault();
      d.open = true;
      const gerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
      d.scrollIntoView({ behavior: gerak ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', '#' + d.id);
    })
  );

  ALL('a[data-skema]').forEach((a) =>
    a.addEventListener('click', () => {
      if (pilihSkema) pilihSkema.value = a.dataset.skema;
    })
  );

  /* ------------------------------------------------------------------ *
   * 3. Formulir                                                        *
   * ------------------------------------------------------------------ */
  const form = ONE('#form-daftar');
  if (!form) return;
  const status = ONE('#status');
  const tombol = ONE('#kirim');
  const blokInstansi = ONE('#blok-instansi');

  function aturJenis() {
    const instansi = form.elements.jenis.value === 'instansi';
    blokInstansi.hidden = !instansi;
    form.elements.instansi.required = instansi;
  }
  ALL('input[name="jenis"]', form).forEach((r) =>
    r.addEventListener('change', aturJenis)
  );
  aturJenis();

  const galatDi = (nama, pesan) => {
    const el = ONE(`[data-galat="${nama}"]`, form);
    const input = form.elements[nama];
    if (el) el.textContent = pesan || '';
    if (input) {
      if (pesan) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  };

  function validasi(d) {
    const g = {};
    if (d.nama.trim().length < 2) g.nama = 'Tulis nama lengkap Anda.';
    const wa = d.wa.replace(/[\s().-]/g, '');
    if (!/^(\+?62|0)\d{8,13}$/.test(wa))
      g.wa = 'Tulis nomor WhatsApp yang aktif, misalnya 0812 3456 7890.';
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))
      g.email = 'Format email belum sesuai.';
    if (d.jenis === 'instansi') {
      if (d.instansi.trim().length < 2) g.instansi = 'Tulis nama instansi.';
      const n = Number(d.peserta);
      if (!Number.isInteger(n) || n < 1 || n > 999)
        g.peserta = 'Isi jumlah peserta, 1 sampai 999.';
    }
    return g;
  }

  function tampilkanStatus(teks, denganWA) {
    status.textContent = teks;
    if (denganWA) {
      const a = document.createElement('a');
      a.href = linkWA(pilihSkema.value);
      a.rel = 'noopener';
      a.textContent = 'Chat WhatsApp';
      status.append(' ', a, '.');
    }
  }

  // Email dan catatan ada di <details>. Buka bila salah satunya bermasalah,
  // supaya galat dan fokus tidak tersembunyi.
  const lain = ONE('#form-lain');
  const bukaLain = (kunci) => {
    if (lain && kunci.some((k) => k === 'email' || k === 'catatan'))
      lain.open = true;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    for (const k of [
      'nama',
      'wa',
      'email',
      'instansi',
      'peserta',
      'catatan',
      'website',
    ])
      data[k] = data[k] ?? '';
    ['nama', 'wa', 'email', 'instansi', 'peserta', 'catatan'].forEach((k) =>
      galatDi(k, '')
    );
    const galat = validasi(data);
    const kunci = Object.keys(galat);
    if (kunci.length) {
      kunci.forEach((k) => galatDi(k, galat[k]));
      tampilkanStatus('Periksa isian yang ditandai.');
      bukaLain(kunci);
      form.elements[kunci[0]].focus();
      return;
    }
    tombol.disabled = true;
    tampilkanStatus('Mengirim.');
    try {
      const res = await fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      const hasil = await res.json().catch(() => ({}));
      if (res.ok && hasil.ok) {
        form.reset();
        aturJenis();
        tampilkanStatus(
          'Data terkirim. Tim ICC akan menghubungi Anda lewat WhatsApp.'
        );
      } else if (res.status === 422 && hasil.galat) {
        Object.entries(hasil.galat).forEach(([k, v]) => galatDi(k, String(v)));
        bukaLain(Object.keys(hasil.galat));
        tampilkanStatus('Periksa isian yang ditandai.');
      } else {
        tampilkanStatus('Data belum terkirim. Coba lagi, atau lewat', true);
      }
    } catch {
      tampilkanStatus('Koneksi bermasalah. Coba lagi, atau lewat', true);
    } finally {
      tombol.disabled = false;
    }
  });
})();
