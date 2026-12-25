import { BedRecord, IcuReport, ShiftKey } from '../types/icu';
import {
  derivePatientStatus,
  formatIdentityCell,
  parseIdentityCell,
} from '../utils/helpers';

export const DRIVE_FOLDER_NAME = 'Laporan Pasien ICU';

export const INDONESIAN_MONTHS = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

export interface DriveSheetFile {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
  monthKey?: string;
}

export interface MasterTemplateRef {
  id: string;
  name: string;
  webViewLink?: string;
}

export class GoogleApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthLabelFromKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIndex = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));
  return `${INDONESIAN_MONTHS[mIndex]} ${yStr}`;
}

export function getMonthlyTitle(monthKey: string): string {
  return `LAPORAN PASIEN BULAN ${getMonthLabelFromKey(monthKey)}`;
}

export function extractMonthKeyFromText(text: string): string | null {
  const upper = (text || '').toUpperCase();
  const yearMatch = upper.match(/\b(20\d{2})\b/);
  if (!yearMatch) return null;
  const year = yearMatch[1];
  for (let i = 0; i < INDONESIAN_MONTHS.length; i++) {
    if (upper.includes(INDONESIAN_MONTHS[i])) {
      return `${year}-${String(i + 1).padStart(2, '0')}`;
    }
  }
  return null;
}

async function fetchJson<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // Ignore JSON parse failure
    }
    throw new GoogleApiError(res.status, message);
  }

  return res.json() as Promise<T>;
}

/**
 * Fetches metadata for the first tab of a spreadsheet so we never hardcode "Sheet1".
 */
export async function getPrimarySheetMeta(
  token: string,
  spreadsheetId: string
): Promise<{ spreadsheetTitle: string; sheetId: number; sheetTitle: string }> {
  const meta = await fetchJson<{
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
    token
  );

  const first = meta.sheets?.[0]?.properties;
  if (!first) {
    throw new GoogleApiError(404, 'Tab spreadsheet tidak ditemukan.');
  }
  return {
    spreadsheetTitle: meta.properties.title,
    sheetId: first.sheetId,
    sheetTitle: first.title,
  };
}

function formatA1Range(sheetTitle: string, cellRange: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'!${cellRange}`;
}

/**
 * Finds or creates the "Laporan Pasien ICU" folder in Google Drive.
 */
export async function ensureIcuFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name = '${DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetchJson<{ files?: Array<{ id: string; name: string }> }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=10`,
    token
  );

  if (searchRes.files && searchRes.files.length > 0) {
    return searchRes.files[0].id;
  }

  const created = await fetchJson<{ id: string }>(
    'https://www.googleapis.com/drive/v3/files?fields=id',
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
        appProperties: { app: 'sim_icu_folder' },
      }),
    }
  );
  return created.id;
}

/**
 * Lists all ICU monthly spreadsheet files created/opened by this app.
 */
export async function listMonthlyIcuSpreadsheets(token: string): Promise<DriveSheetFile[]> {
  const q = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const res = await fetchJson<{
    files?: Array<{
      id: string;
      name: string;
      webViewLink?: string;
      modifiedTime?: string;
      appProperties?: Record<string, string>;
    }>;
  }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,webViewLink,modifiedTime,appProperties)&pageSize=50`,
    token
  );

  const files = res.files || [];
  return files
    .filter(
      (f) =>
        f.appProperties?.app === 'sim_icu' ||
        f.name.toUpperCase().includes('LAPORAN PASIEN')
    )
    .map((f) => ({
      id: f.id,
      name: f.name,
      webViewLink: f.webViewLink,
      modifiedTime: f.modifiedTime,
      monthKey: f.appProperties?.monthKey || extractMonthKeyFromText(f.name) || undefined,
    }));
}

function buildBedRowValues(bed: BedRecord): string[] {
  const identity = bed.nama.trim()
    ? formatIdentityCell(bed.nama, bed.rm, bed.umur)
    : '';
  return [
    bed.bedLabel,
    identity,
    bed.diagnosa,
    bed.kategori,
    bed.agama,
    bed.dokter,
    bed.shifts.pagi.nurse,
    bed.shifts.pagi.kondisi,
    bed.shifts.siang.nurse,
    bed.shifts.siang.kondisi,
    bed.shifts.malam.nurse,
    bed.shifts.malam.kondisi,
  ];
}

function extractPjName(cell: string): string {
  return String(cell || '').replace(/^PJ\s*SHIFT\s*:\s*/i, '').trim();
}

/**
 * Parses a 12-column Google Sheets value matrix into an IcuReport object,
 * storing exact 1-based row numbers so edits never disturb header rows, colors, or dropdowns.
 */
export function parseSheetMatrixToReport(
  values: string[][],
  sheetName: string,
  spreadsheetTitle: string
): IcuReport {
  const row0 = values[0] || [];
  const reportTitle =
    String(row0[1] || row0[0] || spreadsheetTitle || sheetName).trim();

  let pjRowIndex = 5; // 0-based -> Row 6
  for (let i = 0; i < Math.min(values.length, 10); i++) {
    const joined = (values[i] || []).join(' ').toUpperCase();
    if (joined.includes('PJ SHIFT')) {
      pjRowIndex = i;
      break;
    }
  }

  const pjRow = values[pjRowIndex] || [];
  const pjShifts = {
    pagi: extractPjName(pjRow[6] || ''),
    siang: extractPjName(pjRow[8] || ''),
    malam: extractPjName(pjRow[10] || ''),
  };

  let dataStartIndex = pjRowIndex + 2; // 0-based -> Row 8
  for (let i = pjRowIndex; i < Math.min(values.length, pjRowIndex + 4); i++) {
    const joined = (values[i] || []).join(' ').toUpperCase();
    if (joined.includes('NURSE') && joined.includes('KONDISI')) {
      dataStartIndex = i + 1;
      break;
    }
  }

  const beds: BedRecord[] = [];
  for (let r = dataStartIndex; r < values.length; r++) {
    const cols = values[r] || [];
    const bedLabel = String(cols[0] || '').trim();
    if (!bedLabel) continue;

    const rawIdentity = String(cols[1] || '').replace(/\r/g, '').trim();
    const parsed = parseIdentityCell(rawIdentity);

    beds.push({
      id: `bed-${bedLabel.toLowerCase().replace(/\s+/g, '-')}-${r + 1}`,
      rowNumber: r + 1,
      bedLabel,
      isIso: /iso/i.test(bedLabel),
      rawIdentity,
      nama: parsed.nama,
      rm: parsed.rm,
      umur: parsed.umur,
      diagnosa: String(cols[2] || '').replace(/\r/g, '').trim(),
      kategori: String(cols[3] || '').replace(/\r/g, '').trim(),
      agama: String(cols[4] || '').replace(/\r/g, '').trim(),
      dokter: String(cols[5] || '').replace(/\r/g, '').trim(),
      shifts: {
        pagi: {
          nurse: String(cols[6] || '').replace(/\r/g, '').trim(),
          kondisi: String(cols[7] || '').replace(/\r/g, '').trim(),
        },
        siang: {
          nurse: String(cols[8] || '').replace(/\r/g, '').trim(),
          kondisi: String(cols[9] || '').replace(/\r/g, '').trim(),
        },
        malam: {
          nurse: String(cols[10] || '').replace(/\r/g, '').trim(),
          kondisi: String(cols[11] || '').replace(/\r/g, '').trim(),
        },
      },
    });
  }

  return {
    reportTitle,
    sheetName,
    pjRowNumber: pjRowIndex + 1,
    dataStartRow: dataStartIndex + 1,
    pjShifts,
    beds,
    lastSavedAt: new Date().toISOString(),
  };
}

export async function readMonthlySpreadsheet(
  token: string,
  spreadsheetId: string
): Promise<{ report: IcuReport; sheetTitle: string; spreadsheetTitle: string }> {
  const meta = await getPrimarySheetMeta(token, spreadsheetId);
  const range = encodeURIComponent(formatA1Range(meta.sheetTitle, 'A1:L100'));
  const valRes = await fetchJson<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueRenderOption=FORMATTED_VALUE`,
    token
  );

  const report = parseSheetMatrixToReport(
    valRes.values || [],
    meta.sheetTitle,
    meta.spreadsheetTitle
  );
  return {
    report,
    sheetTitle: meta.sheetTitle,
    spreadsheetTitle: meta.spreadsheetTitle,
  };
}

/**
 * VALUE-ONLY update for a single patient bed row (A{row}:L{row}).
 * Leaves all cell colors, borders, fonts, merged cells, and dropdown validations 100% untouched.
 */
export async function updateSingleBedRow(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  bed: BedRecord
): Promise<void> {
  const range = encodeURIComponent(
    formatA1Range(sheetTitle, `A${rowNumber}:L${rowNumber}`)
  );
  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [buildBedRowValues(bed)],
      }),
    }
  );
}

/**
 * VALUE-ONLY clear for a bed row (B{row}:L{row}).
 * Preserves Bed number (column A), ALL colors, borders, and dropdown validations.
 */
export async function clearSingleBedRow(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number
): Promise<void> {
  const range = encodeURIComponent(
    formatA1Range(sheetTitle, `B${rowNumber}:L${rowNumber}`)
  );
  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:clear`,
    token,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

/**
 * VALUE-ONLY update for a single shift's NURSE + KONDISI PASIEN cells (e.g. G{row}:H{row}).
 * Never alters formatting or dropdown validations.
 */
export async function updateShiftCellsOnly(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  shift: ShiftKey,
  nurse: string,
  kondisi: string
): Promise<void> {
  const colRange = shift === 'pagi' ? 'G' : shift === 'siang' ? 'I' : 'K';
  const endCol = shift === 'pagi' ? 'H' : shift === 'siang' ? 'J' : 'L';
  const range = encodeURIComponent(
    formatA1Range(sheetTitle, `${colRange}${rowNumber}:${endCol}${rowNumber}`)
  );
  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[nurse, kondisi]],
      }),
    }
  );
}

/**
 * VALUE-ONLY update for PJ SHIFT cell (G6, I6, or K6) — never modifies header structure or colors.
 */
export async function updatePjShiftCell(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  pjRowNumber: number,
  shift: ShiftKey,
  name: string
): Promise<void> {
  const col = shift === 'pagi' ? 'G' : shift === 'siang' ? 'I' : 'K';
  const range = encodeURIComponent(formatA1Range(sheetTitle, `${col}${pjRowNumber}`));
  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[`PJ SHIFT : ${name}`]],
      }),
    }
  );
}

/**
 * VALUE-ONLY bulk update of data rows + title cell B1 + PJ Shift cells.
 * NEVER clears or overwrites header rows 2-5 or row 7 (so colors, merges, and dropdowns stay 100% intact).
 */
export async function writeReportValuesOnly(
  token: string,
  spreadsheetId: string,
  report: IcuReport
): Promise<string> {
  const meta = await getPrimarySheetMeta(token, spreadsheetId);
  const sheetTitle = meta.sheetTitle;
  const pjRow = report.pjRowNumber || 6;
  const dataStart = report.dataStartRow || 8;

  const data = [
    {
      range: formatA1Range(sheetTitle, 'B1'),
      values: [[report.reportTitle]],
    },
    {
      range: formatA1Range(sheetTitle, `G${pjRow}`),
      values: [[`PJ SHIFT : ${report.pjShifts.pagi}`]],
    },
    {
      range: formatA1Range(sheetTitle, `I${pjRow}`),
      values: [[`PJ SHIFT : ${report.pjShifts.siang}`]],
    },
    {
      range: formatA1Range(sheetTitle, `K${pjRow}`),
      values: [[`PJ SHIFT : ${report.pjShifts.malam}`]],
    },
  ];

  if (report.beds.length > 0) {
    const endRow = dataStart + report.beds.length - 1;
    data.push({
      range: formatA1Range(sheetTitle, `A${dataStart}:L${endRow}`),
      values: report.beds.map(buildBedRowValues),
    });
  }

  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data,
      }),
    }
  );

  return sheetTitle;
}

/**
 * Prepares a clean carry-over report for a new month:
 * Keeps all bed slots; active patients remain, discharged/deceased beds are cleared,
 * and shift handover notes start clean for the new month.
 */
export function buildCarryOverReport(
  source: IcuReport | null,
  targetMonthKey: string,
  carryOverActivePatients: boolean
): IcuReport {
  const title = getMonthlyTitle(targetMonthKey);
  const sheetName = source?.sheetName || getMonthLabelFromKey(targetMonthKey).slice(0, 31);
  const pjRowNumber = source?.pjRowNumber || 6;
  const dataStartRow = source?.dataStartRow || 8;

  const defaultLabels = [
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
    '11', '12', '13', '14', '15', 'ISO 16', 'ISO 17',
  ];

  const sourceBeds: BedRecord[] = source?.beds?.length
    ? source.beds
    : defaultLabels.map((label, idx) => ({
        id: `bed-${label.toLowerCase().replace(/\s+/g, '-')}-${idx + dataStartRow}`,
        rowNumber: idx + dataStartRow,
        bedLabel: label,
        isIso: /iso/i.test(label),
        rawIdentity: '',
        nama: '',
        rm: '',
        umur: '',
        diagnosa: '',
        kategori: '',
        agama: '',
        dokter: '',
        shifts: {
          pagi: { nurse: '', kondisi: '' },
          siang: { nurse: '', kondisi: '' },
          malam: { nurse: '', kondisi: '' },
        },
      }));

  const nextBeds: BedRecord[] = sourceBeds.map((b, idx) => {
    const status = derivePatientStatus(b);
    const keepPatient =
      carryOverActivePatients && (status === 'aktif' || status === 'baru');

    const rowNumber = b.rowNumber || dataStartRow + idx;

    if (!keepPatient) {
      return {
        ...b,
        rowNumber,
        rawIdentity: '',
        nama: '',
        rm: '',
        umur: '',
        diagnosa: '',
        kategori: '',
        agama: '',
        dokter: '',
        manualStatus: undefined,
        shifts: {
          pagi: { nurse: '', kondisi: '' },
          siang: { nurse: '', kondisi: '' },
          malam: { nurse: '', kondisi: '' },
        },
      };
    }

    return {
      ...b,
      rowNumber,
      manualStatus: 'aktif',
      shifts: {
        pagi: { nurse: '', kondisi: '' },
        siang: { nurse: '', kondisi: '' },
        malam: { nurse: '', kondisi: '' },
      },
    };
  });

  return {
    reportTitle: title,
    sheetName,
    pjRowNumber,
    dataStartRow,
    pjShifts: { pagi: '', siang: '', malam: '' },
    beds: nextBeds,
    lastSavedAt: new Date().toISOString(),
  };
}

/**
 * Copies an existing Master Template Google Sheet preserving 100% of colors, borders,
 * merged headers, column widths, row heights, and dropdown data validations.
 *
 * Strategy:
 *   1. Try Google Drive files.copy (preserves entire multi-tab file identically).
 *   2. If Drive files.copy returns 403/404 (template created manually outside app's drive.file scope),
 *      automatically fall back to Sheets API sheets.copyTo(destinationSpreadsheetId), which STILL
 *      copies 100% of colors, conditional formatting, dropdown validations, merges, and dimensions!
 *   3. Then update ONLY values (B1 title, PJ cells, and bed data rows) — NEVER altering formatting.
 */
export async function createMonthlyFromTemplate({
  token,
  templateFileId,
  monthKey,
  reportData,
}: {
  token: string;
  templateFileId: string;
  monthKey: string;
  reportData: IcuReport;
}): Promise<{ file: DriveSheetFile; report: IcuReport; method: 'drive-copy' | 'sheet-copyTo' }> {
  const folderId = await ensureIcuFolder(token);
  const title = getMonthlyTitle(monthKey);
  let newSpreadsheetId = '';
  let newWebViewLink = '';
  let method: 'drive-copy' | 'sheet-copyTo' = 'drive-copy';

  try {
    // 1. Native Drive copy (preserves everything verbatim)
    const copied = await fetchJson<{
      id: string;
      name: string;
      webViewLink?: string;
    }>(
      `https://www.googleapis.com/drive/v3/files/${templateFileId}/copy?fields=id,name,webViewLink`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          name: title,
          parents: [folderId],
          appProperties: {
            app: 'sim_icu',
            monthKey,
          },
        }),
      }
    );
    newSpreadsheetId = copied.id;
    newWebViewLink = copied.webViewLink || `https://docs.google.com/spreadsheets/d/${copied.id}/edit`;
  } catch (err) {
    // Only fall back to Sheets copyTo on 403/404 (file not owned/visible via drive.file)
    if (err instanceof GoogleApiError && (err.status === 403 || err.status === 404)) {
      method = 'sheet-copyTo';
      const srcMeta = await getPrimarySheetMeta(token, templateFileId);

      // Create new empty spreadsheet container
      const created = await fetchJson<{
        spreadsheetId: string;
        spreadsheetUrl: string;
        sheets: Array<{ properties: { sheetId: number; title: string } }>;
      }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
        method: 'POST',
        body: JSON.stringify({
          properties: { title },
        }),
      });
      newSpreadsheetId = created.spreadsheetId;
      newWebViewLink = created.spreadsheetUrl;
      const tempDefaultSheetId = created.sheets[0].properties.sheetId;

      // Move into Drive folder + tag appProperties
      await fetchJson(
        `https://www.googleapis.com/drive/v3/files/${newSpreadsheetId}?addParents=${encodeURIComponent(
          folderId
        )}&fields=id`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            appProperties: {
              app: 'sim_icu',
              monthKey,
            },
          }),
        }
      );

      // Copy entire tab INCLUDING 100% colors, dropdowns, merges, borders, widths, heights
      const copiedSheet = await fetchJson<{ sheetId: number; title: string }>(
        `https://sheets.googleapis.com/v4/spreadsheets/${templateFileId}/sheets/${srcMeta.sheetId}:copyTo`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            destinationSpreadsheetId: newSpreadsheetId,
          }),
        }
      );

      // Rename copied tab cleanly & delete blank default tab
      await fetchJson(
        `https://sheets.googleapis.com/v4/spreadsheets/${newSpreadsheetId}:batchUpdate`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            requests: [
              {
                updateSheetProperties: {
                  properties: {
                    sheetId: copiedSheet.sheetId,
                    title: getMonthLabelFromKey(monthKey).slice(0, 31),
                  },
                  fields: 'title',
                },
              },
              {
                deleteSheet: {
                  sheetId: tempDefaultSheetId,
                },
              },
            ],
          }),
        }
      );
    } else {
      throw err;
    }
  }

  // Update ONLY values (B1 title, PJ cells, and bed data values) — colors & dropdowns untouched!
  const finalReport: IcuReport = {
    ...reportData,
    reportTitle: title,
  };
  const updatedSheetTitle = await writeReportValuesOnly(
    token,
    newSpreadsheetId,
    finalReport
  );

  // Re-read to get exact row numbers & final synced state
  const fresh = await readMonthlySpreadsheet(token, newSpreadsheetId);

  return {
    file: {
      id: newSpreadsheetId,
      name: title,
      webViewLink: newWebViewLink,
      modifiedTime: new Date().toISOString(),
      monthKey,
    },
    report: {
      ...fresh.report,
      sheetName: updatedSheetTitle,
    },
    method,
  };
}

/**
 * Fallback creation when NO Master Template exists yet at all (first-time bootstrap).
 * Creates a clean 12-column ICU sheet matching the exact attached template structure:
 *   Row 1: B1:L1 Title
 *   Row 3-5: LOKASI BED, NAMA/RM/UMUR, DIAGNOSA MEDIS, KATEGORI, AGAMA, DOKTER YANG MERAWAT, DINAS PAGI/SIANG/MALAM
 *   Row 6: PJ SHIFT :
 *   Row 7: NURSE | KONDISI PASIEN
 */
export async function createMonthlySpreadsheet(
  token: string,
  monthKey: string,
  initialReport: IcuReport
): Promise<DriveSheetFile> {
  const folderId = await ensureIcuFolder(token);
  const title = getMonthlyTitle(monthKey);
  const tabTitle = getMonthLabelFromKey(monthKey).slice(0, 31);

  const reportToSave: IcuReport = {
    ...initialReport,
    reportTitle: title,
    sheetName: tabTitle,
    pjRowNumber: 6,
    dataStartRow: 8,
  };

  const created = await fetchJson<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: tabTitle,
            gridProperties: {
              rowCount: Math.max(reportToSave.beds.length + 12, 30),
              columnCount: 12,
              frozenRowCount: 7,
              frozenColumnCount: 2,
            },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const sheetId = created.sheets[0].properties.sheetId;

  await fetchJson(
    `https://www.googleapis.com/drive/v3/files/${spreadsheetId}?addParents=${encodeURIComponent(
      folderId
    )}&fields=id`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({
        appProperties: { app: 'sim_icu', monthKey },
      }),
    }
  );

  // Write exact header template + data values
  const rows: string[][] = [
    ['', title, '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    [
      'LOKASI BED',
      'NAMA\nRM\nUMUR',
      'DIAGNOSA MEDIS',
      'KATEGORI',
      'AGAMA',
      'DOKTER YANG MERAWAT',
      'DINAS PAGI',
      '',
      'DINAS SIANG',
      '',
      'DINAS MALAM',
      '',
    ],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', '', '', ''],
    [
      '',
      '',
      '',
      '',
      '',
      '',
      `PJ SHIFT : ${reportToSave.pjShifts.pagi}`,
      '',
      `PJ SHIFT : ${reportToSave.pjShifts.siang}`,
      '',
      `PJ SHIFT : ${reportToSave.pjShifts.malam}`,
      '',
    ],
    [
      '',
      '',
      '',
      '',
      '',
      '',
      'NURSE',
      'KONDISI PASIEN',
      'NURSE',
      'KONDISI PASIEN',
      'NURSE',
      'KONDISI PASIEN',
    ],
    ...reportToSave.beds.map(buildBedRowValues),
  ];

  const writeRange = encodeURIComponent(
    formatA1Range(tabTitle, `A1:L${rows.length}`)
  );
  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${writeRange}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rows }),
    }
  );

  const merge = (startRow: number, endRow: number, startCol: number, endCol: number) => ({
    mergeCells: {
      range: { sheetId, startRowIndex: startRow, endRowIndex: endRow, startColumnIndex: startCol, endColumnIndex: endCol },
      mergeType: 'MERGE_ALL',
    },
  });

  const colWidth = (index: number, px: number) => ({
    updateDimensionProperties: {
      range: { sheetId, dimension: 'COLUMNS', startIndex: index, endIndex: index + 1 },
      properties: { pixelSize: px },
      fields: 'pixelSize',
    },
  });

  // Add default Kategori dropdown validation matching the uploaded template
  const endDataRow = 7 + reportToSave.beds.length;
  const requests = [
    merge(0, 1, 1, 12),
    merge(2, 7, 0, 1),
    merge(2, 7, 1, 2),
    merge(2, 7, 2, 3),
    merge(2, 7, 3, 4),
    merge(2, 7, 4, 5),
    merge(2, 7, 5, 6),
    merge(2, 5, 6, 8),
    merge(2, 5, 8, 10),
    merge(2, 5, 10, 12),
    merge(5, 6, 6, 8),
    merge(5, 6, 8, 10),
    merge(5, 6, 10, 12),
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 1, endColumnIndex: 12 },
        cell: {
          userEnteredFormat: {
            textFormat: { bold: true, fontSize: 13 },
            horizontalAlignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
          },
        },
        fields: 'userEnteredFormat(textFormat,horizontalAlignment,verticalAlignment)',
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 2, endRowIndex: 7, startColumnIndex: 0, endColumnIndex: 12 },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.945, green: 0.961, blue: 0.976 },
            textFormat: { bold: true, fontSize: 10 },
            horizontalAlignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
            wrapStrategy: 'WRAP',
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)',
      },
    },
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 7, endRowIndex: endDataRow, startColumnIndex: 0, endColumnIndex: 12 },
        cell: {
          userEnteredFormat: {
            verticalAlignment: 'TOP',
            wrapStrategy: 'WRAP',
            textFormat: { fontSize: 10 },
          },
        },
        fields: 'userEnteredFormat(verticalAlignment,wrapStrategy,textFormat)',
      },
    },
    {
      updateBorders: {
        range: { sheetId, startRowIndex: 2, endRowIndex: endDataRow, startColumnIndex: 0, endColumnIndex: 12 },
        top: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        bottom: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        left: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        right: { style: 'SOLID', color: { red: 0.79, green: 0.83, blue: 0.88 } },
        innerHorizontal: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
        innerVertical: { style: 'SOLID', color: { red: 0.88, green: 0.91, blue: 0.94 } },
      },
    },
    // Dropdown for KATEGORI column (D8:D{end})
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 7, endRowIndex: endDataRow, startColumnIndex: 3, endColumnIndex: 4 },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: [
              { userEnteredValue: 'NEURO' },
              { userEnteredValue: 'METABOLIK / PARU' },
              { userEnteredValue: 'BEDAH' },
              { userEnteredValue: 'KARDIO' },
              { userEnteredValue: 'OBGYN' },
              { userEnteredValue: 'ANAK' },
            ],
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    // Dropdown for AGAMA column (E8:E{end})
    {
      setDataValidation: {
        range: { sheetId, startRowIndex: 7, endRowIndex: endDataRow, startColumnIndex: 4, endColumnIndex: 5 },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: [
              { userEnteredValue: 'Islam' },
              { userEnteredValue: 'Kristen' },
              { userEnteredValue: 'Katolik' },
              { userEnteredValue: 'Hindu' },
              { userEnteredValue: 'Buddha' },
              { userEnteredValue: 'Konghucu' },
            ],
          },
          showCustomUi: true,
          strict: false,
        },
      },
    },
    colWidth(0, 82),
    colWidth(1, 195),
    colWidth(2, 275),
    colWidth(3, 130),
    colWidth(4, 90),
    colWidth(5, 220),
    colWidth(6, 110),
    colWidth(7, 300),
    colWidth(8, 110),
    colWidth(9, 300),
    colWidth(10, 110),
    colWidth(11, 300),
  ];

  await fetchJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );

  return {
    id: spreadsheetId,
    name: title,
    webViewLink: created.spreadsheetUrl,
    modifiedTime: new Date().toISOString(),
    monthKey,
  };
}
