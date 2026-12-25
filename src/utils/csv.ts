import { BedRecord, IcuReport } from '../types/icu';
import { formatIdentityCell, parseIdentityCell } from '../utils/helpers';

/**
 * RFC-4180 compliant CSV parser handling quoted multi-line cells and CRLF endings.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(field);
        field = '';
      } else if (char === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function escapeCsvCell(value: string): string {
  const normalized = (value ?? '').replace(/\r\n/g, '\n');
  if (/[",\n\r]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function extractPjName(cell: string): string {
  if (!cell) return '';
  return cell.replace(/^PJ\s*SHIFT\s*:\s*/i, '').trim();
}

export function importReportFromCsv(csvText: string, fileName?: string): IcuReport {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 8) {
    throw new Error('Format CSV tidak sesuai template Laporan Pasien ICU (minimal 8 baris).');
  }

  const row0 = matrix[0] || [];
  const reportTitle =
    (row0[1] || row0[0] || '').trim() ||
    (fileName ? fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ') : 'LAPORAN PASIEN ICU');

  // Locate PJ SHIFT row dynamically (usually row index 5)
  let pjRowIndex = 5;
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const joined = (matrix[i] || []).join(' ').toUpperCase();
    if (joined.includes('PJ SHIFT')) {
      pjRowIndex = i;
      break;
    }
  }

  const pjRow = matrix[pjRowIndex] || [];
  const pjShifts = {
    pagi: extractPjName(pjRow[6] || ''),
    siang: extractPjName(pjRow[8] || ''),
    malam: extractPjName(pjRow[10] || ''),
  };

  // Data starts right after "NURSE,KONDISI PASIEN" row (usually index 7)
  let dataStartIndex = pjRowIndex + 2;
  for (let i = pjRowIndex; i < Math.min(matrix.length, pjRowIndex + 4); i++) {
    const joined = (matrix[i] || []).join(' ').toUpperCase();
    if (joined.includes('NURSE') && joined.includes('KONDISI')) {
      dataStartIndex = i + 1;
      break;
    }
  }

  const beds: BedRecord[] = [];
  for (let r = dataStartIndex; r < matrix.length; r++) {
    const cols = matrix[r] || [];
    const bedLabel = (cols[0] || '').replace(/\r/g, '').trim();
    if (!bedLabel) continue;

    const rawIdentity = (cols[1] || '').replace(/\r/g, '').trim();
    const parsed = parseIdentityCell(rawIdentity);

    beds.push({
      id: `bed-${bedLabel.toLowerCase().replace(/\s+/g, '-')}-${r}`,
      bedLabel,
      isIso: /iso/i.test(bedLabel),
      rawIdentity,
      nama: parsed.nama,
      rm: parsed.rm,
      umur: parsed.umur,
      diagnosa: (cols[2] || '').replace(/\r/g, '').trim(),
      kategori: (cols[3] || '').replace(/\r/g, '').trim(),
      agama: (cols[4] || '').replace(/\r/g, '').trim(),
      dokter: (cols[5] || '').replace(/\r/g, '').trim(),
      shifts: {
        pagi: {
          nurse: (cols[6] || '').replace(/\r/g, '').trim(),
          kondisi: (cols[7] || '').replace(/\r/g, '').trim(),
        },
        siang: {
          nurse: (cols[8] || '').replace(/\r/g, '').trim(),
          kondisi: (cols[9] || '').replace(/\r/g, '').trim(),
        },
        malam: {
          nurse: (cols[10] || '').replace(/\r/g, '').trim(),
          kondisi: (cols[11] || '').replace(/\r/g, '').trim(),
        },
      },
    });
  }

  return {
    reportTitle,
    sheetName: reportTitle.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ').trim() || 'LAPORAN ICU',
    pjShifts,
    beds,
    lastImportedFile: fileName,
  };
}

/**
 * Exports back to the exact 12-column Google Sheets CSV template layout.
 */
export function exportReportToCsv(report: IcuReport): string {
  const rows: string[][] = [
    ['', report.reportTitle, '', '', '', '', '', '', '', '', '', ''],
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
      `PJ SHIFT : ${report.pjShifts.pagi}`,
      '',
      `PJ SHIFT : ${report.pjShifts.siang}`,
      '',
      `PJ SHIFT : ${report.pjShifts.malam}`,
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
  ];

  for (const bed of report.beds) {
    const identity = bed.nama.trim()
      ? formatIdentityCell(bed.nama, bed.rm, bed.umur)
      : '';
    rows.push([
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
    ]);
  }

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
