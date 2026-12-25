import { BedRecord, IcuReport, PatientStatus, ShiftKey } from '../types/icu';

/**
 * Parses messy nurse-entered "NAMA / RM / UMUR" cell values into structured fields.
 * Handles order variations (e.g. name/age/RM vs name/RM/age vs inline "RM 463803").
 */
export function parseIdentityCell(raw: string): {
  nama: string;
  rm: string;
  umur: string;
} {
  const cleaned = raw.replace(/\r/g, '').trim();
  if (!cleaned) {
    return { nama: '', rm: '', umur: '' };
  }

  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let nama = '';
  let rm = '';
  let umur = '';

  const rmInlineRegex = /\bRM\s*[:.]?\s*([0-9]{4,8})\b/i;
  const pureRmRegex = /^[0-9]{4,8}$/;
  const ageRegex = /^(usia\s*)?([0-9]{1,3}\s*(th|thn|tahun|bln|bulan|hr|hari))\b/i;

  for (const line of lines) {
    const inlineRm = line.match(rmInlineRegex);
    if (inlineRm) {
      rm = inlineRm[1];
      const stripped = line.replace(rmInlineRegex, '').replace(/\s+/g, ' ').trim();
      if (stripped && !nama) {
        nama = stripped;
      }
      continue;
    }

    if (!rm && pureRmRegex.test(line)) {
      rm = line;
      continue;
    }

    if (!umur && ageRegex.test(line)) {
      umur = line.replace(/^usia\s*/i, '').trim();
      continue;
    }

    if (!nama) {
      nama = line;
    } else if (!rm && /[0-9]{5,}/.test(line)) {
      const m = line.match(/([0-9]{5,})/);
      if (m) rm = m[1];
    } else if (!umur && /[0-9]{1,3}\s*(th|tahun|thn)/i.test(line)) {
      umur = line;
    }
  }

  if (!nama && lines.length > 0) {
    nama = lines[0];
  }

  return { nama, rm, umur };
}

export function formatIdentityCell(nama: string, rm: string, umur: string): string {
  return [nama.trim(), rm.trim(), umur.trim()].filter(Boolean).join('\n');
}

export function getLatestShiftNote(bed: BedRecord): {
  shift: ShiftKey | null;
  nurse: string;
  kondisi: string;
} {
  const order: ShiftKey[] = ['malam', 'siang', 'pagi'];
  for (const key of order) {
    const note = bed.shifts[key];
    if (note.kondisi.trim() || note.nurse.trim()) {
      return { shift: key, nurse: note.nurse.trim(), kondisi: note.kondisi.trim() };
    }
  }
  return { shift: null, nurse: '', kondisi: '' };
}

export function derivePatientStatus(bed: BedRecord): PatientStatus {
  if (!bed.nama.trim() && !bed.rawIdentity.trim()) {
    return 'kosong';
  }
  if (bed.manualStatus && bed.manualStatus !== 'kosong') {
    return bed.manualStatus;
  }

  const allText = [bed.shifts.malam.kondisi, bed.shifts.siang.kondisi, bed.shifts.pagi.kondisi]
    .join('\n')
    .toLowerCase();

  if (/\b(meninggal|wafat|doa|exitus|death)\b/.test(allText)) {
    return 'meninggal';
  }

  const latest = getLatestShiftNote(bed);
  const latestLower = latest.kondisi.toLowerCase();
  if (/^pindah\b|pindah jam|pindah ke lantai|pindah ranap selesai/.test(latestLower)) {
    return 'pindah';
  }

  if (/\b(pb dari ugd|pb dari ok|pb dari|pasien baru)\b/.test(allText)) {
    return 'baru';
  }

  return 'aktif';
}

export function getStatusLabel(status: PatientStatus): string {
  switch (status) {
    case 'aktif':
      return 'Dirawat';
    case 'baru':
      return 'Pasien Baru';
    case 'pindah':
      return 'Pindah Ruangan';
    case 'meninggal':
      return 'Meninggal';
    case 'kosong':
      return 'Kosong';
  }
}

export function getStatusTextClass(status: PatientStatus): string {
  switch (status) {
    case 'aktif':
      return 'text-teal-700';
    case 'baru':
      return 'text-blue-700';
    case 'pindah':
      return 'text-amber-700';
    case 'meninggal':
      return 'text-red-700';
    case 'kosong':
      return 'text-slate-500';
  }
}

export function getShiftLabel(shift: ShiftKey): string {
  switch (shift) {
    case 'pagi':
      return 'Dinas Pagi';
    case 'siang':
      return 'Dinas Siang';
    case 'malam':
      return 'Dinas Malam';
  }
}

export function getShiftHours(shift: ShiftKey): string {
  switch (shift) {
    case 'pagi':
      return '07.00 – 14.00 WIB';
    case 'siang':
      return '14.00 – 21.00 WIB';
    case 'malam':
      return '21.00 – 07.00 WIB';
  }
}

/**
 * Determines the currently running hospital shift from local time:
 * - Pagi: 07:00 – 13:59
 * - Siang: 14:00 – 20:59
 * - Malam: 21:00 – 06:59
 */
export function getCurrentRunningShift(now: Date = new Date()): ShiftKey {
  const hour = now.getHours();
  if (hour >= 7 && hour < 14) return 'pagi';
  if (hour >= 14 && hour < 21) return 'siang';
  return 'malam';
}

export function isOnVentilator(bed: BedRecord): boolean {
  const combined = [
    bed.diagnosa,
    bed.shifts.malam.kondisi,
    bed.shifts.siang.kondisi,
    bed.shifts.pagi.kondisi,
  ]
    .join(' ')
    .toLowerCase();

  if (!combined.trim()) return false;
  return /\b(ventilator|venti|rf on mv|mechanical ventilation|simv|mode pc|mode ps|vett)\b/.test(
    combined
  );
}

export function extractCareDay(text: string): string | null {
  const match = text.match(/perawta?n\s+hari\s+ke[-\s]*(\d+)/i);
  if (match) return `H${match[1]}`;
  return null;
}

export function extractOxygenSupport(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(venti|ventilator|simv|mode pc|mode ps)\b/.test(lower)) return 'Ventilator';
  if (/\bt-piece\b/.test(lower)) return 'T-piece';
  if (/\bnrm\b/.test(lower)) return 'NRM';
  if (/\bnasal canul|nasal cannula|nk\s*\d/i.test(lower)) return 'Nasal Kanul';
  return '-';
}

export function extractPrimaryDiagnosis(diagnosa: string): string {
  if (!diagnosa.trim()) return '-';
  const lines = diagnosa
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const nonHeader = lines.find(
    (l) => !/^diagnosa\s*(utama|penyerta)/i.test(l)
  );
  if (!nonHeader) return lines[0];
  return nonHeader.replace(/^\*\s*/, '').replace(/^DIAGNOSA UTAMA\s*\*\s*/i, '');
}

export function extractDoctorsList(dokter: string): string[] {
  if (!dokter.trim()) return [];
  return dokter
    .split(',')
    .map((d) => d.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function buildWhatsappHandover(report: IcuReport, shift: ShiftKey): string {
  const pj = report.pjShifts[shift] || '-';
  const header = `*${report.reportTitle}*\n*OPERAN ${getShiftLabel(shift).toUpperCase()}* (${getShiftHours(shift)})\nPJ Shift: ${pj}\n`;

  const lines = report.beds.map((bed) => {
    const status = derivePatientStatus(bed);
    if (status === 'kosong') {
      return `\n*BED ${bed.bedLabel}*: KOSONG`;
    }
    const note = bed.shifts[shift];
    const nurseText = note.nurse ? `Perawat: ${note.nurse}` : 'Perawat: -';
    const kondisiText = note.kondisi.trim() || '(Belum ada catatan pada shift ini)';
    return `\n*BED ${bed.bedLabel}* — ${bed.nama}${bed.rm ? ` (RM ${bed.rm})` : ''}${bed.umur ? `, ${bed.umur}` : ''}\nStatus: ${getStatusLabel(status)} | ${bed.kategori || '-'} | ${nurseText}\n${kondisiText}`;
  });

  return header + lines.join('\n');
}
