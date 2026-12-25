import { BedRecord, IcuReport } from '../types/icu';

export const DEFAULT_BED_LABELS = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  'ISO 16',
  'ISO 17',
];

/**
 * Clean blank template matching the uploaded
 * "Salinan LAPORAN PASIEN BULAN DESEMBER 2026" structure (headers rows 1-7, data from row 8).
 * Contains zero sample patient records.
 */
export function createBlankTemplateReport(
  reportTitle = 'LAPORAN PASIEN BULAN DESEMBER 2026'
): IcuReport {
  const dataStartRow = 8;
  const beds: BedRecord[] = DEFAULT_BED_LABELS.map((bedLabel, idx) => ({
    id: `bed-${bedLabel.toLowerCase().replace(/\s+/g, '-')}-${dataStartRow + idx}`,
    rowNumber: dataStartRow + idx,
    bedLabel,
    isIso: /iso/i.test(bedLabel),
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

  return {
    reportTitle,
    sheetName: 'DESEMBER 2026',
    pjRowNumber: 6,
    dataStartRow,
    pjShifts: { pagi: '', siang: '', malam: '' },
    beds,
  };
}
