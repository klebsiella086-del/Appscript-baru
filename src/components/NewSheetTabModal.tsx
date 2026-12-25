import React, { useEffect, useState } from 'react';
import { X, FilePlus2 } from 'lucide-react';
import {
  NewTabCarryOverMode,
  SheetTabMeta,
  suggestNextSheetTitle,
} from '../services/googleSheetsService';

interface NewSheetTabModalProps {
  open: boolean;
  currentTab: SheetTabMeta | null;
  allTabs: SheetTabMeta[];
  activePatientsCount: number;
  busy?: boolean;
  onClose: () => void;
  onCreate: (newSheetName: string, mode: NewTabCarryOverMode) => void;
}

export const NewSheetTabModal: React.FC<NewSheetTabModalProps> = ({
  open,
  currentTab,
  allTabs,
  activePatientsCount,
  busy = false,
  onClose,
  onCreate,
}) => {
  const [sheetName, setSheetName] = useState('');
  const [mode, setMode] = useState<NewTabCarryOverMode>('carry_over');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !currentTab) return;
    const suggested = suggestNextSheetTitle(
      currentTab.title,
      allTabs.map((t) => t.title)
    );
    setSheetName(suggested);
    setMode(activePatientsCount > 0 ? 'carry_over' : 'blank');
    setError(null);
  }, [open, currentTab, allTabs, activePatientsCount]);

  if (!open || !currentTab) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sheetName.trim();
    if (!trimmed) {
      setError('Nama sheet / tanggal baru wajib diisi.');
      return;
    }
    const exists = allTabs.some(
      (t) => t.title.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setError(`Sheet dengan nama "${trimmed}" sudah ada di file ini. Gunakan nama lain.`);
      return;
    }
    setError(null);
    onCreate(trimmed, mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-sheet-tab-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="new-sheet-tab-title" className="text-base font-semibold text-slate-900">
              Tambah Sheet Tanggal Selanjutnya
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Menduplikasi tab <strong>{currentTab.title}</strong> persis di sampingnya lengkap
              dengan seluruh <strong>warna, border, merge, dan dropdown</strong> asli.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="new-sheet-name" className="mb-1.5 block text-xs font-medium text-slate-700">
              Nama Sheet / Tanggal Baru
            </label>
            <input
              id="new-sheet-name"
              type="text"
              value={sheetName}
              onChange={(e) => {
                setSheetName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Misal: 25 DES atau 25"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Akan ditambahkan langsung di sebelah kanan tab <strong>{currentTab.title}</strong>.
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-700">Isi awal sheet baru</legend>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 p-3 text-xs hover:bg-slate-50">
              <input
                type="radio"
                name="tab-mode"
                value="carry_over"
                checked={mode === 'carry_over'}
                onChange={() => setMode('carry_over')}
                className="mt-0.5 h-4 w-4 text-teal-700 focus:ring-teal-700"
              />
              <div>
                <div className="font-semibold text-slate-900">
                  Bawa pasien aktif ({activePatientsCount} bed)
                </div>
                <div className="mt-0.5 text-slate-500">
                  Pasien aktif/baru tetap disalin; pasien pindah/meninggal, PJ Shift, dan catatan
                  operan dikosongkan.
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 p-3 text-xs hover:bg-slate-50">
              <input
                type="radio"
                name="tab-mode"
                value="blank"
                checked={mode === 'blank'}
                onChange={() => setMode('blank')}
                className="mt-0.5 h-4 w-4 text-teal-700 focus:ring-teal-700"
              />
              <div>
                <div className="font-semibold text-slate-900">Sheet kosong (template bersih)</div>
                <div className="mt-0.5 text-slate-500">
                  Seluruh pasien &amp; shift dikosongkan; nomor bed, warna &amp; dropdown tetap utuh.
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-slate-200 p-3 text-xs hover:bg-slate-50">
              <input
                type="radio"
                name="tab-mode"
                value="exact_copy"
                checked={mode === 'exact_copy'}
                onChange={() => setMode('exact_copy')}
                className="mt-0.5 h-4 w-4 text-teal-700 focus:ring-teal-700"
              />
              <div>
                <div className="font-semibold text-slate-900">Salin persis semua isi</div>
                <div className="mt-0.5 text-slate-500">
                  Duplikat utuh seluruh isi pasien dan catatan shift dari tab {currentTab.title}.
                </div>
              </div>
            </label>
          </fieldset>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              Lanjutkan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
