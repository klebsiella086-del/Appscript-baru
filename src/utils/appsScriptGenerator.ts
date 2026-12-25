import { IcuReport } from '../types/icu';

export interface GasConfig {
  sheetName: string;
  spreadsheetIdOptional: string;
  appTitle: string;
  includeSeedFunction: boolean;
}

export function generateCodeGs(report: IcuReport, config: GasConfig): string {
  const safeSheetName = (config.sheetName || report.sheetName || 'LAPORAN PASIEN')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
  const safeTitle = (config.appTitle || report.reportTitle || 'SIM-ICU Laporan Pasien')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
  const safeId = (config.spreadsheetIdOptional || '').trim().replace(/'/g, "\\'");

  const seedSection = config.includeSeedFunction
    ? `
/**
 * Jalankan fungsi ini SEKALI saja jika Google Sheet masih kosong
 * untuk membuat header template 12 kolom (A-L) dan data awal dari laporan saat ini.
 */
function setupTemplateDanDataAwal() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.DEFAULT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.DEFAULT_SHEET_NAME);
  }
  sheet.clear();

  var title = ${JSON.stringify(report.reportTitle)};
  var pj = ${JSON.stringify(report.pjShifts)};
  var beds = ${JSON.stringify(
    report.beds.map((b) => ({
      bed: b.bedLabel,
      identity: b.nama.trim()
        ? [b.nama.trim(), b.rm.trim(), b.umur.trim()].filter(Boolean).join('\n')
        : '',
      diagnosa: b.diagnosa,
      kategori: b.kategori,
      agama: b.agama,
      dokter: b.dokter,
      pagiNurse: b.shifts.pagi.nurse,
      pagiKondisi: b.shifts.pagi.kondisi,
      siangNurse: b.shifts.siang.nurse,
      siangKondisi: b.shifts.siang.kondisi,
      malamNurse: b.shifts.malam.nurse,
      malamKondisi: b.shifts.malam.kondisi,
    })),
    null,
    2
  )};

  var rows = [
    ['', title, '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    ['LOKASI BED', 'NAMA\\nRM\\nUMUR', 'DIAGNOSA MEDIS', 'KATEGORI', 'AGAMA', 'DOKTER YANG MERAWAT', 'DINAS PAGI', '', 'DINAS SIANG', '', 'DINAS MALAM', ''],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', 'PJ SHIFT : ' + pj.pagi, '', 'PJ SHIFT : ' + pj.siang, '', 'PJ SHIFT : ' + pj.malam, ''],
    ['', '', '', '', '', '', 'NURSE', 'KONDISI PASIEN', 'NURSE', 'KONDISI PASIEN', 'NURSE', 'KONDISI PASIEN']
  ];

  beds.forEach(function(item) {
    rows.push([
      item.bed,
      item.identity,
      item.diagnosa,
      item.kategori,
      item.agama,
      item.dokter,
      item.pagiNurse,
      item.pagiKondisi,
      item.siangNurse,
      item.siangKondisi,
      item.malamNurse,
      item.malamKondisi
    ]);
  });

  sheet.getRange(1, 1, rows.length, 12).setValues(rows);

  // Merge header sesuai template asli ICU
  sheet.getRange('B1:L1').merge().setFontWeight('bold').setFontSize(13).setHorizontalAlignment('center');
  sheet.getRange('A3:A7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('B3:B7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('C3:C7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('D3:D7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('E3:E7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('F3:F7').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('G3:H5').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('I3:J5').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('K3:L5').merge().setVerticalAlignment('middle').setHorizontalAlignment('center').setFontWeight('bold');
  sheet.getRange('G6:H6').merge().setFontWeight('bold').setHorizontalAlignment('left');
  sheet.getRange('I6:J6').merge().setFontWeight('bold').setHorizontalAlignment('left');
  sheet.getRange('K6:L6').merge().setFontWeight('bold').setHorizontalAlignment('left');
  sheet.getRange('G7:L7').setFontWeight('bold').setHorizontalAlignment('center');

  // Wrap text & lebar kolom agar rapi
  sheet.getRange(1, 1, rows.length, 12).setWrap(true).setVerticalAlignment('top');
  sheet.setColumnWidths(1, 1, 80);
  sheet.setColumnWidths(2, 1, 190);
  sheet.setColumnWidths(3, 1, 280);
  sheet.setColumnWidths(4, 1, 130);
  sheet.setColumnWidths(5, 1, 90);
  sheet.setColumnWidths(6, 1, 220);
  sheet.setColumnWidths(7, 1, 110);
  sheet.setColumnWidths(8, 1, 310);
  sheet.setColumnWidths(9, 1, 110);
  sheet.setColumnWidths(10, 1, 310);
  sheet.setColumnWidths(11, 1, 110);
  sheet.setColumnWidths(12, 1, 310);

  sheet.setFrozenRows(7);
  sheet.setFrozenColumns(2);
  SpreadsheetApp.flush();
  return 'Berhasil membuat template ' + CONFIG.DEFAULT_SHEET_NAME;
}
`
    : '';

  return `/**
 * ============================================================================
 * SIM-ICU — Backend Google Apps Script (Database: Google Sheets 12 Kolom A-L)
 * ============================================================================
 * Struktur sheet yang didukung:
 *   Baris 1      : Judul Laporan (kolom B1)
 *   Baris 3-5    : Header utama (LOKASI BED, NAMA/RM/UMUR, DIAGNOSA, KATEGORI, AGAMA, DPJP, DINAS PAGI/SIANG/MALAM)
 *   Baris 6      : PJ SHIFT : <nama> (kolom G6, I6, K6)
 *   Baris 7      : NURSE | KONDISI PASIEN (kolom G7:L7)
 *   Baris 8 dst  : Data Bed ICU (1 - 15, ISO 16, ISO 17)
 */

var CONFIG = {
  // Kosongkan jika script terikat langsung ke Google Sheets (Extensions > Apps Script).
  // Isi Spreadsheet ID jika deploy sebagai script standalone.
  SPREADSHEET_ID: '${safeId}',
  DEFAULT_SHEET_NAME: '${safeSheetName}',
  APP_TITLE: '${safeTitle}'
};

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(CONFIG.APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getSpreadsheet_(spreadsheetId) {
  if (spreadsheetId) {
    return SpreadsheetApp.openById(spreadsheetId);
  }
  if (CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateIcuFolder_() {
  var folderName = 'Laporan Pasien ICU';
  var iter = DriveApp.getFoldersByName(folderName);
  if (iter.hasNext()) {
    return iter.next();
  }
  return DriveApp.createFolder(folderName);
}

function getFileRegistry_() {
  var raw = PropertiesService.getScriptProperties().getProperty('ICU_FILES_JSON');
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function registerMonthlyFile_(id, name) {
  var list = getFileRegistry_().filter(function(item) { return item.id !== id; });
  list.unshift({ id: id, name: name });
  PropertiesService.getScriptProperties().setProperty('ICU_FILES_JSON', JSON.stringify(list.slice(0, 60)));
}

function listMonthlyFiles_() {
  var base = getSpreadsheet_();
  var result = [{ id: base.getId(), name: base.getName() }];
  var seen = {};
  seen[base.getId()] = true;

  getFileRegistry_().forEach(function(item) {
    if (item && item.id && !seen[item.id]) {
      try {
        var f = DriveApp.getFileById(item.id);
        if (!f.isTrashed()) {
          seen[item.id] = true;
          result.push({ id: item.id, name: f.getName() });
        }
      } catch (e) {
        // Lewati jika file sudah dihapus
      }
    }
  });
  return result;
}

function getTargetSheet_(sheetName, spreadsheetId) {
  var ss = getSpreadsheet_(spreadsheetId);
  if (sheetName) {
    var requested = ss.getSheetByName(sheetName);
    if (requested) return requested;
  }
  var defaultSheet = ss.getSheetByName(CONFIG.DEFAULT_SHEET_NAME);
  if (defaultSheet) return defaultSheet;
  return ss.getSheets()[0];
}

function listSheets(spreadsheetId) {
  var ss = getSpreadsheet_(spreadsheetId);
  return ss.getSheets().map(function(s) { return s.getName(); });
}

function findHeaderRows_(values) {
  var pjRowIndex = 5; // 0-based (baris 6)
  for (var i = 0; i < Math.min(values.length, 10); i++) {
    var line = values[i].join(' ').toUpperCase();
    if (line.indexOf('PJ SHIFT') !== -1) {
      pjRowIndex = i;
      break;
    }
  }
  var dataStartIndex = pjRowIndex + 2; // 0-based (baris 8)
  for (var j = pjRowIndex; j < Math.min(values.length, pjRowIndex + 4); j++) {
    var rowText = values[j].join(' ').toUpperCase();
    if (rowText.indexOf('NURSE') !== -1 && rowText.indexOf('KONDISI') !== -1) {
      dataStartIndex = j + 1;
      break;
    }
  }
  return { pjRowIndex: pjRowIndex, dataStartIndex: dataStartIndex };
}

function stripPjPrefix_(cell) {
  return String(cell || '').replace(/^PJ\\s*SHIFT\\s*:\\s*/i, '').trim();
}

function parseIdentity_(raw) {
  var cleaned = String(raw || '').replace(/\\r/g, '').trim();
  if (!cleaned) return { nama: '', rm: '', umur: '' };
  var lines = cleaned.split('\\n').map(function(l) { return l.trim(); }).filter(Boolean);
  var nama = '', rm = '', umur = '';
  var rmInline = /\\bRM\\s*[:.]?\\s*([0-9]{4,8})\\b/i;
  var pureRm = /^[0-9]{4,8}$/;
  var ageRe = /^(usia\\s*)?([0-9]{1,3}\\s*(th|thn|tahun|bln|bulan|hr|hari))\\b/i;

  lines.forEach(function(line) {
    var m = line.match(rmInline);
    if (m) {
      rm = m[1];
      var stripped = line.replace(rmInline, '').replace(/\\s+/g, ' ').trim();
      if (stripped && !nama) nama = stripped;
      return;
    }
    if (!rm && pureRm.test(line)) {
      rm = line;
      return;
    }
    if (!umur && ageRe.test(line)) {
      umur = line.replace(/^usia\\s*/i, '').trim();
      return;
    }
    if (!nama) nama = line;
  });

  return { nama: nama || lines[0] || '', rm: rm, umur: umur };
}

function deriveStatus_(bed) {
  if (!bed.rawIdentity && !bed.nama) return 'kosong';
  var all = [bed.shifts.malam.kondisi, bed.shifts.siang.kondisi, bed.shifts.pagi.kondisi]
    .join('\\n').toLowerCase();
  if (/\\b(meninggal|wafat|doa|exitus|death)\\b/.test(all)) return 'meninggal';
  var latest = bed.shifts.malam.kondisi || bed.shifts.siang.kondisi || bed.shifts.pagi.kondisi || '';
  if (/^pindah\\b|pindah jam|pindah ke lantai/i.test(latest.trim())) return 'pindah';
  if (/\\b(pb dari ugd|pb dari ok|pb dari|pasien baru)\\b/.test(all)) return 'baru';
  return 'aktif';
}

/**
 * Mengambil seluruh data laporan ICU dari file & tab Google Sheets.
 */
function getReportData(sheetName, spreadsheetId) {
  var ss = getSpreadsheet_(spreadsheetId);
  var sheet = getTargetSheet_(sheetName, ss.getId());
  var lastRow = Math.max(sheet.getLastRow(), 8);
  var values = sheet.getRange(1, 1, lastRow, 12).getDisplayValues();
  var meta = findHeaderRows_(values);

  var title = String(values[0][1] || values[0][0] || sheet.getName()).trim();
  var pjRow = values[meta.pjRowIndex] || [];
  var pjShifts = {
    pagi: stripPjPrefix_(pjRow[6]),
    siang: stripPjPrefix_(pjRow[8]),
    malam: stripPjPrefix_(pjRow[10])
  };

  var beds = [];
  for (var r = meta.dataStartIndex; r < values.length; r++) {
    var row = values[r];
    var bedLabel = String(row[0] || '').trim();
    if (!bedLabel) continue;
    var rawId = String(row[1] || '').trim();
    var parsed = parseIdentity_(rawId);
    var bedObj = {
      rowNumber: r + 1,
      bedLabel: bedLabel,
      rawIdentity: rawId,
      nama: parsed.nama,
      rm: parsed.rm,
      umur: parsed.umur,
      diagnosa: String(row[2] || '').trim(),
      kategori: String(row[3] || '').trim(),
      agama: String(row[4] || '').trim(),
      dokter: String(row[5] || '').trim(),
      shifts: {
        pagi: { nurse: String(row[6] || '').trim(), kondisi: String(row[7] || '').trim() },
        siang: { nurse: String(row[8] || '').trim(), kondisi: String(row[9] || '').trim() },
        malam: { nurse: String(row[10] || '').trim(), kondisi: String(row[11] || '').trim() }
      }
    };
    bedObj.status = deriveStatus_(bedObj);
    beds.push(bedObj);
  }

  return {
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    spreadsheetUrl: ss.getUrl(),
    availableFiles: listMonthlyFiles_(),
    sheetName: sheet.getName(),
    availableSheets: listSheets(ss.getId()),
    reportTitle: title,
    pjRowNumber: meta.pjRowIndex + 1,
    pjShifts: pjShifts,
    beds: beds,
    updatedAt: new Date().toISOString()
  };
}

/**
 * Menyimpan perubahan data 1 bed (aman dipakai bersamaan oleh banyak perawat via LockService).
 */
function saveBedRecord(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getTargetSheet_(payload.sheetName, payload.spreadsheetId);
    var rowNum = Number(payload.rowNumber);
    if (!rowNum || rowNum < 8) {
      throw new Error('Nomor baris bed tidak valid: ' + rowNum);
    }

    var identity = '';
    if (payload.nama && payload.nama.trim()) {
      identity = [payload.nama.trim(), (payload.rm || '').trim(), (payload.umur || '').trim()]
        .filter(Boolean)
        .join('\\n');
    }

    var rowValues = [[
      String(payload.bedLabel || '').trim(),
      identity,
      String(payload.diagnosa || '').trim(),
      String(payload.kategori || '').trim(),
      String(payload.agama || '').trim(),
      String(payload.dokter || '').trim(),
      String((payload.shifts && payload.shifts.pagi && payload.shifts.pagi.nurse) || '').trim(),
      String((payload.shifts && payload.shifts.pagi && payload.shifts.pagi.kondisi) || '').trim(),
      String((payload.shifts && payload.shifts.siang && payload.shifts.siang.nurse) || '').trim(),
      String((payload.shifts && payload.shifts.siang && payload.shifts.siang.kondisi) || '').trim(),
      String((payload.shifts && payload.shifts.malam && payload.shifts.malam.nurse) || '').trim(),
      String((payload.shifts && payload.shifts.malam && payload.shifts.malam.kondisi) || '').trim()
    ]];

    sheet.getRange(rowNum, 1, 1, 12).setValues(rowValues);
    SpreadsheetApp.flush();
    return getReportData(sheet.getName(), payload.spreadsheetId);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Memperbarui catatan 1 shift saja (untuk input cepat operan jaga).
 */
function updateShiftCell(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getTargetSheet_(payload.sheetName, payload.spreadsheetId);
    var rowNum = Number(payload.rowNumber);
    var colStart = payload.shift === 'pagi' ? 7 : payload.shift === 'siang' ? 9 : 11;
    sheet.getRange(rowNum, colStart, 1, 2).setValues([[
      String(payload.nurse || '').trim(),
      String(payload.kondisi || '').trim()
    ]]);
    SpreadsheetApp.flush();
    return getReportData(sheet.getName(), payload.spreadsheetId);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Memperbarui nama PJ SHIFT (Pagi / Siang / Malam).
 */
function updatePjShift(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getTargetSheet_(payload.sheetName, payload.spreadsheetId);
    var lastRow = Math.min(sheet.getLastRow(), 10);
    var values = sheet.getRange(1, 1, lastRow, 12).getDisplayValues();
    var meta = findHeaderRows_(values);
    var col = payload.shift === 'pagi' ? 7 : payload.shift === 'siang' ? 9 : 11;
    sheet.getRange(meta.pjRowIndex + 1, col).setValue('PJ SHIFT : ' + String(payload.name || '').trim());
    SpreadsheetApp.flush();
    return getReportData(sheet.getName(), payload.spreadsheetId);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengosongkan isi bed (warna, border & dropdown tetap utuh).
 */
function clearBed(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getTargetSheet_(payload.sheetName, payload.spreadsheetId);
    var rowNum = Number(payload.rowNumber);
    sheet.getRange(rowNum, 2, 1, 11).clearContent();
    SpreadsheetApp.flush();
    return getReportData(sheet.getName(), payload.spreadsheetId);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Membuat FILE Google Sheets baru untuk bulan berikutnya di folder "Laporan Pasien ICU".
 * Menggunakan DriveApp.makeCopy sehingga 100% warna, border, merge & dropdown tetap utuh.
 */
function createNewMonthFile(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var srcSs = getSpreadsheet_(payload.sourceSpreadsheetId);
    var newTitle = String(payload.newTitle || '').trim();
    if (!newTitle) throw new Error('Judul file bulan baru wajib diisi.');

    var folder = getOrCreateIcuFolder_();
    var copiedFile = DriveApp.getFileById(srcSs.getId()).makeCopy(newTitle, folder);
    var newSs = SpreadsheetApp.openById(copiedFile.getId());
    var newSheet = newSs.getSheets()[0];

    // Ubah hanya judul B1 (header baris 2-7, warna, merge & dropdown tetap utuh)
    newSheet.getRange('B1').setValue(newTitle);

    var lastRow = Math.max(newSheet.getLastRow(), 8);
    var values = newSheet.getRange(1, 1, lastRow, 12).getDisplayValues();
    var meta = findHeaderRows_(values);

    // Reset PJ SHIFT tanpa merusak merge/format
    newSheet.getRange(meta.pjRowIndex + 1, 7).setValue('PJ SHIFT : ');
    newSheet.getRange(meta.pjRowIndex + 1, 9).setValue('PJ SHIFT : ');
    newSheet.getRange(meta.pjRowIndex + 1, 11).setValue('PJ SHIFT : ');

    var carryOver = Boolean(payload.carryOverActive);
    for (var r = meta.dataStartIndex; r < values.length; r++) {
      var row = values[r];
      var bedLabel = String(row[0] || '').trim();
      if (!bedLabel) continue;
      var rawId = String(row[1] || '').trim();
      var parsed = parseIdentity_(rawId);
      var bedObj = {
        rawIdentity: rawId,
        nama: parsed.nama,
        shifts: {
          pagi: { kondisi: String(row[7] || '') },
          siang: { kondisi: String(row[9] || '') },
          malam: { kondisi: String(row[11] || '') }
        }
      };
      var status = deriveStatus_(bedObj);
      var rowNum = r + 1;

      if (carryOver && (status === 'aktif' || status === 'baru')) {
        // Bawa pasien aktif, kosongkan catatan operan shift (G-L) saja
        newSheet.getRange(rowNum, 7, 1, 6).clearContent();
      } else {
        // Kosongkan isi kolom B-L saja (nomor bed, warna & dropdown tetap utuh)
        newSheet.getRange(rowNum, 2, 1, 11).clearContent();
      }
    }

    SpreadsheetApp.flush();
    registerMonthlyFile_(newSs.getId(), newTitle);
    return getReportData(newSheet.getName(), newSs.getId());
  } finally {
    lock.releaseLock();
  }
}

/**
 * Alternatif: Membuat tab bulan baru di dalam file spreadsheet yang sama.
 */
function duplicateForNewMonth(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getSpreadsheet_(payload.spreadsheetId);
    var src = getTargetSheet_(payload.sourceSheetName, ss.getId());
    var newName = String(payload.newSheetName || '').trim().slice(0, 31);
    if (!newName) throw new Error('Nama tab baru wajib diisi.');
    if (ss.getSheetByName(newName)) throw new Error('Tab "' + newName + '" sudah ada.');

    var copy = src.copyTo(ss).setName(newName);
    var title = String(payload.newTitle || newName).trim();
    copy.getRange('B1').setValue(title);

    var lastRow = Math.max(copy.getLastRow(), 8);
    var values = copy.getRange(1, 1, lastRow, 12).getDisplayValues();
    var meta = findHeaderRows_(values);
    if (lastRow > meta.dataStartIndex) {
      copy.getRange(meta.dataStartIndex + 1, 7, lastRow - meta.dataStartIndex, 6).clearContent();
    }
    SpreadsheetApp.flush();
    return getReportData(newName, ss.getId());
  } finally {
    lock.releaseLock();
  }
}
${seedSection}`;
}

export function generateIndexHtml(config: GasConfig): string {
  const safeTitle = config.appTitle || 'SIM-ICU — Laporan Pasien';
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #64748b;
      --accent: #0f766e;
      --accent-hover: #115e59;
      --danger: #b91c1c;
      --amber: #b45309;
      --blue: #1d4ed8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      font-size: 14px;
      line-height: 1.5;
    }
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 12px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 20;
    }
    .brand { font-size: 16px; font-weight: 700; color: var(--text); }
    .sub { font-size: 12px; color: var(--muted); }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    select, input, textarea {
      font: inherit;
      padding: 7px 10px;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: var(--surface);
      color: var(--text);
    }
    input:focus, select:focus, textarea:focus {
      outline: 2px solid #99f6e4;
      border-color: var(--accent);
    }
    button {
      font: inherit;
      font-size: 13px;
      font-weight: 500;
      padding: 7px 12px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      cursor: pointer;
      white-space: nowrap;
    }
    button:hover { background: #f1f5f9; }
    button.primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #fff;
    }
    button.primary:hover { background: var(--accent-hover); }
    button.danger { color: var(--danger); border-color: #fecaca; }
    button.active {
      background: #0f172a;
      color: #fff;
      border-color: #0f172a;
    }
    main { max-width: 1380px; margin: 0 auto; padding: 20px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .stat {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
    }
    .stat-label { font-size: 12px; color: var(--muted); }
    .stat-val { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 2px; }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 12px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1px solid #f1f5f9;
      padding-bottom: 6px;
    }
    .bed-no { font-weight: 700; font-family: monospace; font-size: 14px; }
    .meta { font-size: 12px; color: var(--muted); }
    .name { font-size: 15px; font-weight: 600; }
    .note {
      font-size: 12.5px;
      color: #334155;
      white-space: pre-wrap;
      background: #f8fafc;
      padding: 8px 10px;
      border-radius: 6px;
      max-height: 150px;
      overflow-y: auto;
    }
    .st-aktif { color: var(--accent); font-weight: 600; font-size: 12px; }
    .st-baru { color: var(--blue); font-weight: 600; font-size: 12px; }
    .st-pindah { color: var(--amber); font-weight: 600; font-size: 12px; }
    .st-meninggal { color: var(--danger); font-weight: 600; font-size: 12px; }
    .st-kosong { color: var(--muted); font-weight: 500; font-size: 12px; }
    .modal-bg {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      background: var(--surface);
      border-radius: 10px;
      width: 100%;
      max-width: 780px;
      max-height: 92vh;
      overflow-y: auto;
      padding: 20px;
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .full { grid-column: 1 / -1; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 4px; }
    textarea { width: 100%; min-height: 80px; resize: vertical; }
    input[type="text"], select.full-w { width: 100%; }
    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: #0f172a;
      color: #fff;
      padding: 10px 16px;
      border-radius: 8px;
      font-size: 13px;
      display: none;
      z-index: 60;
    }
    .toast.show { display: block; }
    @media (max-width: 640px) {
      .form-grid { grid-template-columns: 1fr; }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <div class="brand" id="reportTitle">SIM-ICU Laporan Pasien</div>
      <div class="sub">Database terhubung langsung ke Google Sheets</div>
    </div>
    <div class="controls">
      <select id="fileSelect" onchange="loadData('', this.value)" aria-label="Pilih file bulan"></select>
      <select id="sheetSelect" onchange="loadData(this.value, currentFileId)" aria-label="Pilih tab"></select>
      <button class="primary" onclick="openNewFileModal()">+ File Bulan Baru</button>
      <button onclick="copyWhatsapp()">Salin WA</button>
      <button onclick="loadData(currentSheet, currentFileId)">Muat Ulang</button>
    </div>
  </header>

  <main>
    <div class="stats" id="stats"></div>

    <div class="toolbar">
      <div class="tabs">
        <button id="tab-pagi" onclick="setShift('pagi')">Dinas Pagi</button>
        <button id="tab-siang" onclick="setShift('siang')">Dinas Siang</button>
        <button id="tab-malam" class="active" onclick="setShift('malam')">Dinas Malam</button>
      </div>
      <div class="controls">
        <input type="text" id="searchInput" placeholder="Cari bed, nama, RM, diagnosa..." oninput="render()" />
        <select id="kategoriFilter" onchange="render()">
          <option value="">Semua Kategori</option>
          <option value="NEURO">NEURO</option>
          <option value="METABOLIK / PARU">METABOLIK / PARU</option>
          <option value="BEDAH">BEDAH</option>
        </select>
        <button onclick="promptPjShift()" id="pjBtn">PJ Shift: -</button>
      </div>
    </div>

    <div id="loading" class="sub" style="padding:24px 0;">Memuat data dari Google Sheets...</div>
    <div class="grid" id="bedGrid"></div>
  </main>

  <div class="modal-bg" id="editModal">
    <div class="modal">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;" id="modalTitle">Edit Bed</h3>
        <button onclick="closeModal()">Tutup</button>
      </div>
      <form id="editForm" onsubmit="submitForm(event)">
        <div class="form-grid">
          <div>
            <label>Nama Pasien</label>
            <input type="text" id="fNama" />
          </div>
          <div>
            <label>No. RM</label>
            <input type="text" id="fRm" />
          </div>
          <div>
            <label>Umur</label>
            <input type="text" id="fUmur" />
          </div>
          <div>
            <label>Kategori</label>
            <select id="fKategori" class="full-w">
              <option value="">-</option>
              <option value="NEURO">NEURO</option>
              <option value="METABOLIK / PARU">METABOLIK / PARU</option>
              <option value="BEDAH">BEDAH</option>
              <option value="KARDIO">KARDIO</option>
            </select>
          </div>
          <div>
            <label>Agama</label>
            <input type="text" id="fAgama" />
          </div>
          <div>
            <label>Dokter yang Merawat (DPJP)</label>
            <input type="text" id="fDokter" />
          </div>
          <div class="full">
            <label>Diagnosa Medis</label>
            <textarea id="fDiagnosa"></textarea>
          </div>
          <div>
            <label>Perawat Dinas Pagi</label>
            <input type="text" id="fPagiNurse" />
          </div>
          <div>
            <label>Perawat Dinas Siang</label>
            <input type="text" id="fSiangNurse" />
          </div>
          <div class="full">
            <label>Kondisi & Rencana — Dinas Pagi</label>
            <textarea id="fPagiKondisi"></textarea>
          </div>
          <div class="full">
            <label>Kondisi & Rencana — Dinas Siang</label>
            <textarea id="fSiangKondisi"></textarea>
          </div>
          <div>
            <label>Perawat Dinas Malam</label>
            <input type="text" id="fMalamNurse" />
          </div>
          <div class="full">
            <label>Kondisi & Rencana — Dinas Malam</label>
            <textarea id="fMalamKondisi"></textarea>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:16px;gap:8px;flex-wrap:wrap;">
          <button type="button" class="danger" onclick="emptyBed()">Kosongkan Bed</button>
          <div style="display:flex;gap:8px;">
            <button type="button" onclick="closeModal()">Batal</button>
            <button type="submit" class="primary" id="saveBtn">Simpan ke Google Sheets</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <div class="modal-bg" id="newFileModal">
    <div class="modal" style="max-width:460px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="margin:0;">Buat File Bulan Baru</h3>
        <button onclick="closeNewFileModal()">Tutup</button>
      </div>
      <p class="sub" style="margin-top:0;">Menyalin seluruh warna, border, merge &amp; dropdown asli ke file Google Sheets baru di folder <strong>Laporan Pasien ICU</strong>.</p>
      <form onsubmit="submitNewFile(event)">
        <div class="form-grid" style="margin-top:12px;">
          <div>
            <label>Bulan</label>
            <select id="nfMonth" class="full-w">
              <option value="JANUARI">JANUARI</option>
              <option value="FEBRUARI">FEBRUARI</option>
              <option value="MARET">MARET</option>
              <option value="APRIL">APRIL</option>
              <option value="MEI">MEI</option>
              <option value="JUNI">JUNI</option>
              <option value="JULI">JULI</option>
              <option value="AGUSTUS">AGUSTUS</option>
              <option value="SEPTEMBER">SEPTEMBER</option>
              <option value="OKTOBER">OKTOBER</option>
              <option value="NOVEMBER">NOVEMBER</option>
              <option value="DESEMBER">DESEMBER</option>
            </select>
          </div>
          <div>
            <label>Tahun</label>
            <input type="text" id="nfYear" value="2027" />
          </div>
          <div class="full" style="margin-top:4px;">
            <label style="display:flex;align-items:center;gap:8px;font-weight:500;">
              <input type="checkbox" id="nfCarryOver" checked />
              Lanjutkan pasien yang masih dirawat (catatan shift dikosongkan)
            </label>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px;">
          <button type="button" onclick="closeNewFileModal()">Batal</button>
          <button type="submit" class="primary" id="nfSubmitBtn">Buat File di Drive</button>
        </div>
      </form>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    var report = null;
    var currentShift = 'malam';
    var currentSheet = '';
    var currentFileId = '';
    var editingBed = null;

    var STATUS_LABELS = {
      aktif: 'Dirawat',
      baru: 'Pasien Baru',
      pindah: 'Pindah Ruangan',
      meninggal: 'Meninggal',
      kosong: 'Kosong'
    };

    function showToast(msg) {
      var el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(function() { el.classList.remove('show'); }, 2600);
    }

    function applyReportData(data) {
      report = data;
      currentSheet = data.sheetName;
      currentFileId = data.spreadsheetId || '';
      document.getElementById('loading').style.display = 'none';
      document.getElementById('reportTitle').textContent = data.reportTitle;

      var fSel = document.getElementById('fileSelect');
      fSel.innerHTML = '';
      (data.availableFiles || []).forEach(function(f) {
        var opt = document.createElement('option');
        opt.value = f.id;
        opt.textContent = f.name;
        if (f.id === data.spreadsheetId) opt.selected = true;
        fSel.appendChild(opt);
      });

      var sel = document.getElementById('sheetSelect');
      sel.innerHTML = '';
      (data.availableSheets || []).forEach(function(name) {
        var opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        if (name === data.sheetName) opt.selected = true;
        sel.appendChild(opt);
      });
      render();
    }

    function loadData(sheetName, fileId) {
      document.getElementById('loading').style.display = 'block';
      google.script.run
        .withSuccessHandler(applyReportData)
        .withFailureHandler(function(err) {
          document.getElementById('loading').textContent = 'Gagal memuat: ' + err.message;
        })
        .getReportData(sheetName || '', fileId || '');
    }

    function openNewFileModal() {
      var now = new Date();
      var months = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'];
      document.getElementById('nfMonth').value = months[now.getMonth()];
      document.getElementById('nfYear').value = String(now.getFullYear());
      document.getElementById('newFileModal').classList.add('open');
    }

    function closeNewFileModal() {
      document.getElementById('newFileModal').classList.remove('open');
    }

    function submitNewFile(e) {
      e.preventDefault();
      var month = document.getElementById('nfMonth').value;
      var year = document.getElementById('nfYear').value.trim();
      var carryOver = document.getElementById('nfCarryOver').checked;
      var newTitle = 'LAPORAN PASIEN BULAN ' + month + ' ' + year;
      var btn = document.getElementById('nfSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Membuat...';
      google.script.run
        .withSuccessHandler(function(data) {
          btn.disabled = false;
          btn.textContent = 'Buat File di Drive';
          closeNewFileModal();
          applyReportData(data);
          showToast('File baru berhasil dibuat di Google Drive');
        })
        .withFailureHandler(function(err) {
          btn.disabled = false;
          btn.textContent = 'Buat File di Drive';
          showToast('Gagal membuat file: ' + err.message);
        })
        .createNewMonthFile({
          sourceSpreadsheetId: currentFileId,
          newTitle: newTitle,
          carryOverActive: carryOver
        });
    }

    function setShift(shift) {
      currentShift = shift;
      ['pagi', 'siang', 'malam'].forEach(function(s) {
        document.getElementById('tab-' + s).classList.toggle('active', s === shift);
      });
      render();
    }

    function escapeHtml(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function render() {
      if (!report) return;
      var q = document.getElementById('searchInput').value.toLowerCase().trim();
      var kat = document.getElementById('kategoriFilter').value;

      document.getElementById('pjBtn').textContent = 'PJ Shift: ' + (report.pjShifts[currentShift] || '-');

      var total = report.beds.length;
      var terisi = 0, kosong = 0, baru = 0, pindah = 0, meninggal = 0;
      report.beds.forEach(function(b) {
        if (b.status === 'kosong') kosong++;
        else terisi++;
        if (b.status === 'baru') baru++;
        if (b.status === 'pindah') pindah++;
        if (b.status === 'meninggal') meninggal++;
      });
      var bor = total ? Math.round((terisi / total) * 100) : 0;

      document.getElementById('stats').innerHTML =
        '<div class="stat"><div class="stat-label">BOR ICU</div><div class="stat-val">' + bor + '%</div></div>' +
        '<div class="stat"><div class="stat-label">Terisi / Total Bed</div><div class="stat-val">' + terisi + ' / ' + total + '</div></div>' +
        '<div class="stat"><div class="stat-label">Bed Kosong</div><div class="stat-val">' + kosong + '</div></div>' +
        '<div class="stat"><div class="stat-label">Pasien Baru</div><div class="stat-val">' + baru + '</div></div>' +
        '<div class="stat"><div class="stat-label">Pindah / Meninggal</div><div class="stat-val">' + pindah + ' / ' + meninggal + '</div></div>';

      var filtered = report.beds.filter(function(b) {
        if (kat && b.kategori !== kat) return false;
        if (!q) return true;
        var hay = [b.bedLabel, b.nama, b.rm, b.diagnosa, b.dokter, b.kategori, b.shifts[currentShift].nurse, b.shifts[currentShift].kondisi].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      var html = filtered.map(function(b) {
        var note = b.shifts[currentShift];
        var statusCls = 'st-' + (b.status || 'kosong');
        var statusLabel = STATUS_LABELS[b.status] || 'Kosong';
        if (b.status === 'kosong') {
          return '<div class="card">' +
            '<div class="card-top"><span class="bed-no">BED ' + escapeHtml(b.bedLabel) + '</span><span class="' + statusCls + '">' + statusLabel + '</span></div>' +
            '<div class="meta">Belum ada pasien ditempatkan.</div>' +
            '<div style="margin-top:auto;"><button onclick="openEdit(' + b.rowNumber + ')">Isi Pasien Baru</button></div>' +
          '</div>';
        }
        return '<div class="card">' +
          '<div class="card-top"><span class="bed-no">BED ' + escapeHtml(b.bedLabel) + '</span><span class="' + statusCls + '">' + statusLabel + '</span></div>' +
          '<div><div class="name">' + escapeHtml(b.nama) + '</div>' +
          '<div class="meta">RM ' + escapeHtml(b.rm || '-') + ' · ' + escapeHtml(b.umur || '-') + ' · ' + escapeHtml(b.kategori || '-') + '</div></div>' +
          '<div class="meta">DPJP: ' + escapeHtml(b.dokter || '-') + '</div>' +
          '<div class="meta">Perawat (' + currentShift.toUpperCase() + '): <strong>' + escapeHtml(note.nurse || '-') + '</strong></div>' +
          '<div class="note">' + escapeHtml(note.kondisi || 'Belum ada catatan pada shift ini.') + '</div>' +
          '<div style="display:flex;justify-content:flex-end;"><button onclick="openEdit(' + b.rowNumber + ')">Edit / Operan</button></div>' +
        '</div>';
      }).join('');

      document.getElementById('bedGrid').innerHTML = html || '<div class="sub">Tidak ada data yang cocok dengan filter.</div>';
    }

    function openEdit(rowNumber) {
      editingBed = report.beds.find(function(b) { return b.rowNumber === rowNumber; });
      if (!editingBed) return;
      document.getElementById('modalTitle').textContent = 'Edit BED ' + editingBed.bedLabel;
      document.getElementById('fNama').value = editingBed.nama;
      document.getElementById('fRm').value = editingBed.rm;
      document.getElementById('fUmur').value = editingBed.umur;
      document.getElementById('fKategori').value = editingBed.kategori;
      document.getElementById('fAgama').value = editingBed.agama;
      document.getElementById('fDokter').value = editingBed.dokter;
      document.getElementById('fDiagnosa').value = editingBed.diagnosa;
      document.getElementById('fPagiNurse').value = editingBed.shifts.pagi.nurse;
      document.getElementById('fPagiKondisi').value = editingBed.shifts.pagi.kondisi;
      document.getElementById('fSiangNurse').value = editingBed.shifts.siang.nurse;
      document.getElementById('fSiangKondisi').value = editingBed.shifts.siang.kondisi;
      document.getElementById('fMalamNurse').value = editingBed.shifts.malam.nurse;
      document.getElementById('fMalamKondisi').value = editingBed.shifts.malam.kondisi;
      document.getElementById('editModal').classList.add('open');
    }

    function closeModal() {
      document.getElementById('editModal').classList.remove('open');
      editingBed = null;
    }

    function submitForm(e) {
      e.preventDefault();
      if (!editingBed) return;
      var btn = document.getElementById('saveBtn');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
      var payload = {
        spreadsheetId: currentFileId,
        sheetName: currentSheet,
        rowNumber: editingBed.rowNumber,
        bedLabel: editingBed.bedLabel,
        nama: document.getElementById('fNama').value,
        rm: document.getElementById('fRm').value,
        umur: document.getElementById('fUmur').value,
        kategori: document.getElementById('fKategori').value,
        agama: document.getElementById('fAgama').value,
        dokter: document.getElementById('fDokter').value,
        diagnosa: document.getElementById('fDiagnosa').value,
        shifts: {
          pagi: { nurse: document.getElementById('fPagiNurse').value, kondisi: document.getElementById('fPagiKondisi').value },
          siang: { nurse: document.getElementById('fSiangNurse').value, kondisi: document.getElementById('fSiangKondisi').value },
          malam: { nurse: document.getElementById('fMalamNurse').value, kondisi: document.getElementById('fMalamKondisi').value }
        }
      };
      google.script.run
        .withSuccessHandler(function(data) {
          applyReportData(data);
          btn.disabled = false;
          btn.textContent = 'Simpan ke Google Sheets';
          closeModal();
          showToast('Berhasil disimpan ke Google Sheets');
        })
        .withFailureHandler(function(err) {
          btn.disabled = false;
          btn.textContent = 'Simpan ke Google Sheets';
          showToast('Gagal menyimpan: ' + err.message);
        })
        .saveBedRecord(payload);
    }

    function emptyBed() {
      if (!editingBed) return;
      if (!confirm('Kosongkan seluruh data BED ' + editingBed.bedLabel + '?')) return;
      google.script.run
        .withSuccessHandler(function(data) {
          applyReportData(data);
          closeModal();
          showToast('BED ' + editingBed.bedLabel + ' dikosongkan');
        })
        .clearBed({ spreadsheetId: currentFileId, sheetName: currentSheet, rowNumber: editingBed.rowNumber });
    }

    function promptPjShift() {
      var val = prompt('Nama PJ Shift (' + currentShift.toUpperCase() + '):', report.pjShifts[currentShift] || '');
      if (val === null) return;
      google.script.run
        .withSuccessHandler(function(data) {
          applyReportData(data);
          showToast('PJ Shift diperbarui');
        })
        .updatePjShift({ spreadsheetId: currentFileId, sheetName: currentSheet, shift: currentShift, name: val });
    }

    function copyWhatsapp() {
      if (!report) return;
      var text = '*' + report.reportTitle + '*\\n*OPERAN DINAS ' + currentShift.toUpperCase() + '*\\nPJ Shift: ' + (report.pjShifts[currentShift] || '-') + '\\n';
      report.beds.forEach(function(b) {
        if (b.status === 'kosong') {
          text += '\\n*BED ' + b.bedLabel + '*: KOSONG';
        } else {
          var n = b.shifts[currentShift];
          text += '\\n*BED ' + b.bedLabel + '* — ' + b.nama + ' (RM ' + (b.rm || '-') + ', ' + (b.umur || '-') + ')\\nPerawat: ' + (n.nurse || '-') + '\\n' + (n.kondisi || '(Belum ada catatan)');
        }
      });
      navigator.clipboard.writeText(text).then(function() {
        showToast('Format operan WhatsApp disalin');
      });
    }

    loadData('', '');
  </script>
</body>
</html>`;
}
