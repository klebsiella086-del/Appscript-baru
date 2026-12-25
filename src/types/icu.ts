export type ShiftKey = 'pagi' | 'siang' | 'malam';

export type PatientStatus =
  | 'kosong'
  | 'aktif'
  | 'baru'
  | 'pindah'
  | 'meninggal';

export interface ShiftNote {
  nurse: string;
  kondisi: string;
}

export interface BedRecord {
  id: string;
  rowNumber?: number;
  bedLabel: string;
  isIso: boolean;
  rawIdentity: string;
  nama: string;
  rm: string;
  umur: string;
  diagnosa: string;
  kategori: string;
  agama: string;
  dokter: string;
  shifts: {
    pagi: ShiftNote;
    siang: ShiftNote;
    malam: ShiftNote;
  };
  manualStatus?: PatientStatus;
  updatedAt?: string;
}

export interface IcuReport {
  reportTitle: string;
  sheetName: string;
  pjRowNumber?: number;
  dataStartRow?: number;
  pjShifts: {
    pagi: string;
    siang: string;
    malam: string;
  };
  beds: BedRecord[];
  lastImportedFile?: string;
  lastSavedAt?: string;
}

export interface SheetDropdownOptions {
  kategori: string[];
  agama: string[];
  dokter: string[];
}

export type ActiveTab = 'beranda' | 'operan' | 'tabel' | 'statistik' | 'appscript';
