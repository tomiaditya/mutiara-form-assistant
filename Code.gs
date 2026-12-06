/**
 * MUTIARA FORM ASSISTANT v0.9.8
 * TEMPLATE CODE.GS STANDAR UNTUK SEMUA PEGAWAI
 *
 * Setiap pegawai memasang KODE YANG SAMA ini di project Apps Script
 * miliknya sendiri, lalu membuat deployment Web App sendiri.
 * Aplikasi menyimpan URL /exec masing-masing pegawai.
 *
 * Deploy:
 *   Execute as: Me
 *   Who has access: Anyone with Google account
 *
 * Akun yang membuat deployment harus memiliki akses minimal Viewer
 * ke Spreadsheet yang akan dibaca. Karena setiap pegawai deploy
 * menggunakan akun masing-masing, akses data tetap mengikuti akun itu.
 *
 * Endpoint yang dipakai aplikasi:
 *   /exec?callback=...&spreadsheetId=...&sheetName=...
 * Respons JSONP: { success, spreadsheet, sheet, total, data }.
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var callback = String(params.callback || '');
  var result;

  try {
    // Callback JSONP wajib dan dibatasi untuk mencegah injeksi kode.
    if (!/^[A-Za-z_$][A-Za-z0-9_$\.]*$/.test(callback)) {
      throw new Error('Callback JSONP tidak valid atau tidak dikirim.');
    }

    var spreadsheetId = String(params.spreadsheetId || '').trim();
    var sheetName = String(params.sheetName || 'Database Jurnal').trim();

    if (!spreadsheetId) {
      throw new Error('Link atau ID Google Spreadsheet belum diisi.');
    }
    if (!/^[A-Za-z0-9_-]{20,}$/.test(spreadsheetId)) {
      throw new Error('Format ID Google Spreadsheet tidak valid.');
    }
    if (!sheetName) {
      throw new Error('Nama tab Spreadsheet belum diisi.');
    }

    // Script berjalan sebagai pemilik deployment (pegawai yang memasang script).
    var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    var sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) {
      throw new Error('Tab "' + sheetName + '" tidak ditemukan. Periksa nama tab.');
    }

    var lastRow = sheet.getLastRow();
    var lastColumn = sheet.getLastColumn();
    var rows = [];

    if (lastRow >= 2 && lastColumn >= 1) {
      var values = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
      var headers = values[0].map(function(value) {
        return String(value == null ? '' : value).trim();
      });

      rows = values.slice(1).filter(function(row) {
        return row.some(function(cell) {
          return cell !== '' && cell !== null;
        });
      }).map(function(row) {
        var item = {};
        headers.forEach(function(header, index) {
          if (!header) return;
          var value = row[index];
          if (value instanceof Date) {
            value = Utilities.formatDate(
              value,
              spreadsheet.getSpreadsheetTimeZone(),
              'dd/MM/yyyy'
            );
          }
          item[header] = value === null || value === undefined ? '' : value;
        });
        return item;
      });
    }

    result = {
      success: true,
      spreadsheet: spreadsheet.getName(),
      sheet: sheetName,
      total: rows.length,
      data: rows
    };
  } catch (error) {
    result = {
      success: false,
      error: String(error && error.message ? error.message : error)
    };
  }

  return ContentService
    .createTextOutput(callback + '(' + JSON.stringify(result) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/**
 * TES MANUAL DI EDITOR APPS SCRIPT.
 * Isi spreadsheetId dan sheetName di bawah, lalu jalankan fungsi ini.
 * Fungsi ini hanya menguji akses dan menulis hasil ke Execution log.
 */
function testSpreadsheetAccess() {
  var spreadsheetId = 'TEMPEL_ID_SPREADSHEET_DI_SINI';
  var sheetName = 'Database Jurnal';

  if (spreadsheetId === 'TEMPEL_ID_SPREADSHEET_DI_SINI') {
    throw new Error('Isi spreadsheetId pada fungsi testSpreadsheetAccess terlebih dahulu.');
  }

  var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  var sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) throw new Error('Tab tidak ditemukan: ' + sheetName);

  Logger.log('Koneksi berhasil: ' + spreadsheet.getName());
  Logger.log('Tab: ' + sheet.getName());
  Logger.log('Jumlah baris data: ' + Math.max(0, sheet.getLastRow() - 1));
}
