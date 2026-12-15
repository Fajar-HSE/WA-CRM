/**
 * Penerima formulir pendaftaran: Google Apps Script yang menulis ke Google Sheets.
 *
 * Pasang:
 *  1. Buat Google Sheet baru. Menu Extensions > Apps Script. Tempel berkas ini.
 *  2. Project Settings > Script properties > tambah TOKEN = teks acak panjang.
 *     Nilai yang sama dipasang di Cloudflare sebagai SHEETS_TOKEN.
 *  3. Isi EMAIL_PEMBERITAHUAN di bawah bila ingin email tiap ada pendaftar baru.
 *  4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *     Salin URL berakhiran /exec ke Cloudflare sebagai SHEETS_WEBHOOK_URL.
 *  Setiap mengubah kode, buat deployment versi baru.
 */
const NAMA_SHEET = 'Pendaftar';
const EMAIL_PEMBERITAHUAN = ''; // contoh: 'admin@contoh.id'. Kosongkan untuk mematikan email.
const KOLOM = ['Waktu', 'Jenis', 'Nama', 'Instansi', 'Jumlah peserta', 'WhatsApp', 'Email', 'Skema', 'Catatan'];

function doPost(e) {
  let d;
  try {
    d = JSON.parse(e.postData.contents);
  } catch (err) {
    return keluar({ ok: false, pesan: 'json' });
  }
  const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  if (!token || d.token !== token) return keluar({ ok: false, pesan: 'token' });

  const kunci = LockService.getScriptLock();
  kunci.waitLock(10000);
  try {
    const buku = SpreadsheetApp.getActiveSpreadsheet();
    const lembar = buku.getSheetByName(NAMA_SHEET) || buku.insertSheet(NAMA_SHEET);
    if (lembar.getLastRow() === 0) {
      lembar.appendRow(KOLOM);
      lembar.setFrozenRows(1);
      lembar.getRange('F:F').setNumberFormat('@'); // nomor WhatsApp sebagai teks
    }
    lembar.appendRow([
      new Date(d.waktu || Date.now()),
      aman(d.jenis),
      aman(d.nama),
      aman(d.instansi),
      aman(d.peserta),
      aman(d.wa),
      aman(d.email),
      aman(d.skema),
      aman(d.catatan),
    ]);
    if (EMAIL_PEMBERITAHUAN) {
      MailApp.sendEmail({
        to: EMAIL_PEMBERITAHUAN,
        subject: 'Pendaftar baru: ' + aman(d.nama) + ' (' + aman(d.skema) + ')',
        body: KOLOM.slice(1)
          .map(function (k, i) {
            return k + ': ' + [d.jenis, d.nama, d.instansi, d.peserta, d.wa, d.email, d.skema, d.catatan][i];
          })
          .join('\n'),
      });
    }
  } finally {
    kunci.releaseLock();
  }
  return keluar({ ok: true });
}

// Cegah injeksi rumus: nilai yang diawali = + - @ dijadikan teks biasa.
function aman(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function keluar(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
