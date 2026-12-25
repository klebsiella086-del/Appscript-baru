import React, { useEffect, useState } from 'react';
import { X, Link2, Check, Trash2, ExternalLink, Pencil } from 'lucide-react';
import {
  DriveSheetFile,
  MasterTemplateRef,
  extractSpreadsheetId,
  getPrimarySheetMeta,
} from '../services/googleSheetsService';

interface TemplateSettingsModalProps {
  open: boolean;
  token: string | null;
  currentTemplate: MasterTemplateRef | null;
  driveFiles: DriveSheetFile[];
  onClose: () => void;
  onSaveTemplate: (template: MasterTemplateRef | null) => void;
  onOpenExistingById: (file: DriveSheetFile) => void;
}

export const TemplateSettingsModal: React.FC<TemplateSettingsModalProps> = ({
  open,
  token,
  currentTemplate,
  driveFiles,
  onClose,
  onSaveTemplate,
  onOpenExistingById,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openImmediately, setOpenImmediately] = useState(true);

  useEffect(() => {
    if (!open) return;
    setNameInput(currentTemplate?.name || '');
    setUrlInput(currentTemplate?.webViewLink || currentTemplate?.id || '');
    setError(null);
    setOpenImmediately(!currentTemplate);
  }, [open, currentTemplate]);

  if (!open) return null;

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setError('Tempel link lengkap Google Sheets (https://docs.google.com/spreadsheets/d/...) atau Spreadsheet ID yang valid.');
      return;
    }

    const canonicalUrl = `https://docs.google.com/spreadsheets/d/${id}/edit`;
    const customName = nameInput.trim();

    // If user only edited the display label for the already-saved template ID, save directly
    if (currentTemplate && id === currentTemplate.id && customName) {
      const updatedRef: MasterTemplateRef = {
        id,
        name: customName,
        webViewLink: canonicalUrl,
      };
      onSaveTemplate(updatedRef);
      if (openImmediately) {
        onOpenExistingById({
          id,
          name: updatedRef.name,
          webViewLink: updatedRef.webViewLink,
        });
      }
      onClose();
      return;
    }

    if (!token) {
      setError('Sesi Google belum tersedia. Silakan masuk kembali.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const meta = await getPrimarySheetMeta(token, id);
      const ref: MasterTemplateRef = {
        id,
        name:
          customName && (!currentTemplate || id === currentTemplate.id)
            ? customName
            : meta.spreadsheetTitle,
        webViewLink: canonicalUrl,
      };
      onSaveTemplate(ref);
      if (openImmediately) {
        onOpenExistingById({
          id,
          name: meta.spreadsheetTitle,
          webViewLink: ref.webViewLink,
        });
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? `Tidak dapat mengakses spreadsheet tersebut: ${err.message}`
          : 'Pastikan akun Google Anda memiliki akses ke spreadsheet tersebut.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-modal-title"
      onClick={() => !verifying && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="template-modal-title" className="text-base font-semibold text-slate-900">
              Template Acuan (Warna, Format &amp; Dropdown)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Hubungkan atau ubah link file Google Sheets master Anda. Setiap bulan &amp; tahun
              berikutnya, aplikasi menyalin seluruh <strong>warna, border, merge, dan dropdown</strong>{' '}
              secara utuh dari template ini tanpa merubah formatnya.
            </p>
          </div>
          <button
            type="button"
            disabled={verifying}
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {currentTemplate && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <div className="font-medium text-teal-900">Master template tersimpan</div>
              <div className="truncate font-semibold text-teal-950">{currentTemplate.name}</div>
            </div>
            <a
              href={
                currentTemplate.webViewLink ||
                `https://docs.google.com/spreadsheets/d/${currentTemplate.id}/edit`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-white px-2.5 py-1.5 font-medium text-teal-800 whitespace-nowrap shrink-0 hover:bg-teal-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Edit di Sheets
            </a>
          </div>
        )}

        <form onSubmit={handleSaveUrl} className="mt-4 space-y-4">
          <div>
            <label htmlFor="tpl-name" className="mb-1.5 block text-xs font-medium text-slate-700">
              Nama / Label Template (opsional)
            </label>
            <div className="relative">
              <Pencil className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="tpl-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Otomatis mengikuti nama file di Google Sheets"
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tpl-url" className="mb-1.5 block text-xs font-medium text-slate-700">
              Link atau ID Google Sheets Master Template
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="tpl-url"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
            {currentTemplate && (
              <p className="mt-1 text-[11px] text-slate-500">
                Ubah link/ID di atas untuk mengganti file acuan, atau ubah nama labelnya lalu simpan.
              </p>
            )}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 select-none">
            <input
              type="checkbox"
              checked={openImmediately}
              onChange={(e) => setOpenImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            Sekaligus buka file tersebut sebagai laporan aktif saat ini
          </label>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          {driveFiles.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 text-xs font-medium text-slate-600">
                Atau pilih dari file laporan di Google Drive:
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {driveFiles.map((file) => {
                  const isSelected = currentTemplate?.id === file.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => {
                        onSaveTemplate({
                          id: file.id,
                          name: file.name,
                          webViewLink: file.webViewLink,
                        });
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'border-teal-700 bg-teal-50 font-semibold text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{file.name}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            {currentTemplate ? (
              <button
                type="button"
                disabled={verifying}
                onClick={() => {
                  onSaveTemplate(null);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus acuan
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={verifying}
                onClick={onClose}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={verifying}
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {verifying ? 'Memverifikasi...' : 'Simpan Template'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
