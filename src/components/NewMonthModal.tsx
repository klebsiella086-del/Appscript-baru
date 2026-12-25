import React, { useEffect, useState } from 'react';
import { X, FolderPlus } from 'lucide-react';
import {
  INDONESIAN_MONTHS,
  getMonthKey,
  getMonthlyTitle,
} from '../services/googleSheetsService';

interface NewMonthModalProps {
  open: boolean;
  defaultMonthKey?: string;
  hasActiveSource: boolean;
  templateName?: string;
  activePatientsCount: number;
  busy: boolean;
  onClose: () => void;
  onCreate: (monthKey: string, carryOver: boolean) => void;
}

export const NewMonthModal: React.FC<NewMonthModalProps> = ({
  open,
  defaultMonthKey,
  hasActiveSource,
  templateName,
  activePatientsCount,
  busy,
  onClose,
  onCreate,
}) => {
  const initialKey = defaultMonthKey || getMonthKey(new Date());
  const [year, setYear] = useState(Number(initialKey.split('-')[0]) || new Date().getFullYear());
  const [month, setMonth] = useState(Number(initialKey.split('-')[1]) || new Date().getMonth() + 1);
  const [mode, setMode] = useState<'carry' | 'empty'>(
    hasActiveSource && activePatientsCount > 0 ? 'carry' : 'empty'
  );

  useEffect(() => {
    if (!open) return;
    const key = defaultMonthKey || getMonthKey(new Date());
    setYear(Number(key.split('-')[0]) || new Date().getFullYear());
    setMonth(Number(key.split('-')[1]) || new Date().getMonth() + 1);
    setMode(hasActiveSource && activePatientsCount > 0 ? 'carry' : 'empty');
  }, [open, defaultMonthKey, hasActiveSource, activePatientsCount]);

  if (!open) return null;

  const selectedMonthKey = `${year}-${String(month).padStart(2, '0')}`;
  const fileTitle = getMonthlyTitle(selectedMonthKey);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(selectedMonthKey, mode === 'carry');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-month-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="new-month-title" className="text-base font-semibold text-slate-900">
              Buat File Google Sheets Bulan Baru
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              File baru otomatis tersimpan di folder Google Drive <strong>Laporan Pasien ICU</strong>{' '}
              mengikuti format template Anda.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nm-month" className="mb-1 block text-xs font-medium text-slate-700">
                Bulan
              </label>
              <select
                id="nm-month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              >
                {INDONESIAN_MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="nm-year" className="mb-1 block text-xs font-medium text-slate-700">
                Tahun
              </label>
              <input
                id="nm-year"
                type="number"
                min={2024}
                max={2035}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
          </div>

          <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            <div>
              Nama file baru:{' '}
              <span className="font-mono font-semibold text-slate-900">{fileTitle}</span>
            </div>
            {templateName ? (
              <div className="text-teal-800">
                Menyalin warna, border, merge &amp; dropdown persis dari:{' '}
                <strong className="font-semibold">{templateName}</strong>
              </div>
            ) : (
              <div className="text-slate-500">
                Tips: hubungkan link Google Sheet master di menu <strong>Atur Template Master</strong>{' '}
                agar seluruh warna &amp; dropdown asli selalu disalin persis.
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-1">
            <p className="text-xs font-semibold text-slate-700">Isi awal file baru:</p>

            {hasActiveSource && activePatientsCount > 0 && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 p-3 text-xs hover:bg-slate-50">
                <input
                  type="radio"
                  name="monthMode"
                  checked={mode === 'carry'}
                  onChange={() => setMode('carry')}
                  className="mt-0.5 text-teal-700 focus:ring-teal-700"
                />
                <div>
                  <span className="font-semibold text-slate-900">
                    Lanjutkan pasien aktif ({activePatientsCount} pasien dirawat)
                  </span>
                  <p className="mt-0.5 text-slate-500">
                    Pasien yang masih dirawat dibawa ke file bulan baru; bed pindah/meninggal dan
                    catatan operan shift dikosongkan.
                  </p>
                </div>
              </label>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 p-3 text-xs hover:bg-slate-50">
              <input
                type="radio"
                name="monthMode"
                checked={mode === 'empty'}
                onChange={() => setMode('empty')}
                className="mt-0.5 text-teal-700 focus:ring-teal-700"
              />
              <div>
                <span className="font-semibold text-slate-900">
                  Template kosong (sesuai template terbaru)
                </span>
                <p className="mt-0.5 text-slate-500">
                  Seluruh baris pasien &amp; catatan shift kosong, siap diisi mulai hari pertama
                  bulan baru dengan warna dan dropdown tetap utuh.
                </p>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 hover:bg-teal-800 disabled:opacity-60"
            >
              <FolderPlus className="h-4 w-4" />
              {busy ? 'Membuat...' : 'Buat File di Drive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
