import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileSpreadsheet, BookOpen } from 'lucide-react';
import { IcuReport } from '../types/icu';
import {
  GasConfig,
  generateCodeGs,
  generateIndexHtml,
} from '../utils/appsScriptGenerator';
import { exportReportToCsv, triggerDownload } from '../utils/csv';

interface AppsScriptViewProps {
  report: IcuReport;
  onNotify: (msg: string) => void;
}

type ScriptTab = 'code' | 'html' | 'panduan';

export const AppsScriptView: React.FC<AppsScriptViewProps> = ({ report, onNotify }) => {
  const [subTab, setSubTab] = useState<ScriptTab>('code');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [config, setConfig] = useState<GasConfig>({
    sheetName: report.sheetName || 'LAPORAN PASIEN',
    spreadsheetIdOptional: '',
    appTitle: report.reportTitle || 'SIM-ICU Laporan Pasien',
    includeSeedFunction: true,
  });

  const codeGs = useMemo(() => generateCodeGs(report, config), [report, config]);
  const indexHtml = useMemo(() => generateIndexHtml(config), [config]);

  const handleCopy = async (key: string, content: string, label: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKey(key);
      onNotify(`${label} berhasil disalin ke clipboard.`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Gunakan tombol Unduh.');
    }
  };

  const handleDownloadCsv = () => {
    const csv = exportReportToCsv(report);
    triggerDownload(
      `${(config.sheetName || 'LAPORAN_ICU').replace(/[^a-zA-Z0-9]+/g, '_')}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    onNotify('CSV template Google Sheets berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Configuration Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Generator Google Apps Script (Database Google Sheets)
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Kode di bawah sudah disesuaikan persis dengan struktur 12 kolom (A–L) pada file
              laporan ICU Anda. Tinggal salin ke editor Apps Script di Google Sheets lalu Deploy
              sebagai Web App.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            Unduh CSV Sheets
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="gas-sheet-name" className="mb-1 block text-xs font-medium text-slate-700">
              Nama Tab Google Sheet
            </label>
            <input
              id="gas-sheet-name"
              type="text"
              value={config.sheetName}
              onChange={(e) => setConfig((prev) => ({ ...prev, sheetName: e.target.value }))}
              placeholder="Contoh: DESEMBER 2026"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div>
            <label htmlFor="gas-title" className="mb-1 block text-xs font-medium text-slate-700">
              Judul Web App
            </label>
            <input
              id="gas-title"
              type="text"
              value={config.appTitle}
              onChange={(e) => setConfig((prev) => ({ ...prev, appTitle: e.target.value }))}
              placeholder="SIM-ICU Laporan Pasien"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div>
            <label htmlFor="gas-ss-id" className="mb-1 block text-xs font-medium text-slate-700">
              Spreadsheet ID (opsional)
            </label>
            <input
              id="gas-ss-id"
              type="text"
              value={config.spreadsheetIdOptional}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, spreadsheetIdOptional: e.target.value }))
              }
              placeholder="Kosongkan jika script terikat di Sheet"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
        </div>

        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
          <input
            type="checkbox"
            checked={config.includeSeedFunction}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, includeSeedFunction: e.target.checked }))
            }
            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
          />
          Sertakan fungsi <span className="font-mono">setupTemplateDanDataAwal()</span> beserta{' '}
          {report.beds.length} bed & catatan saat ini
        </label>
      </section>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setSubTab('code')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'code'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Code.gs
          </button>
          <button
            type="button"
            onClick={() => setSubTab('html')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'html'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Index.html
          </button>
          <button
            type="button"
            onClick={() => setSubTab('panduan')}
            className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'panduan'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Panduan Deploy
          </button>
        </div>

        {subTab !== 'panduan' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (subTab === 'code') {
                  triggerDownload('Code.gs', codeGs, 'text/plain;charset=utf-8;');
                  onNotify('File Code.gs diunduh.');
                } else {
                  triggerDownload('Index.html', indexHtml, 'text/html;charset=utf-8;');
                  onNotify('File Index.html diunduh.');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh {subTab === 'code' ? 'Code.gs' : 'Index.html'}
            </button>
            <button
              type="button"
              onClick={() =>
                subTab === 'code'
                  ? handleCopy('code', codeGs, 'Code.gs')
                  : handleCopy('html', indexHtml, 'Index.html')
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800"
            >
              {copiedKey === subTab ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === subTab
                ? 'Tersalin'
                : `Salin ${subTab === 'code' ? 'Code.gs' : 'Index.html'}`}
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {subTab === 'code' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-400">
            <span className="font-mono">Code.gs</span>
            <span>
              Backend · <span className="font-mono tabular-nums">{codeGs.split('\n').length}</span>{' '}
              baris
            </span>
          </div>
          <pre className="max-h-[600px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{codeGs}</code>
          </pre>
        </div>
      )}

      {subTab === 'html' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-400">
            <span className="font-mono">Index.html</span>
            <span>
              Frontend Web App ·{' '}
              <span className="font-mono tabular-nums">{indexHtml.split('\n').length}</span> baris
            </span>
          </div>
          <pre className="max-h-[600px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{indexHtml}</code>
          </pre>
        </div>
      )}

      {subTab === 'panduan' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Langkah Memasang Web App ke Google Sheets
          </h3>
          <ol className="mt-5 space-y-5 text-sm text-slate-700">
            <li className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900">
                1
              </span>
              <div>
                <p className="font-semibold text-slate-900">Siapkan file Google Sheets</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Buat Google Sheet baru (kosong) atau impor file CSV laporan pasien ICU Anda ke
                  Google Drive lalu buka dengan Google Sheets. Pastikan nama tab sesuai kolom{' '}
                  <strong>Nama Tab Google Sheet</strong> di atas (contoh:{' '}
                  <span className="font-mono text-xs">{config.sheetName}</span>).
                </p>
              </div>
            </li>

            <li className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900">
                2
              </span>
              <div>
                <p className="font-semibold text-slate-900">Buka Editor Apps Script</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Dari menu atas Google Sheets, klik <strong>Ekstensi → Apps Script</strong>. Hapus
                  isi awal file <span className="font-mono text-xs">Code.gs</span> lalu tempel seluruh
                  isi dari tab <strong>Code.gs</strong>.
                </p>
              </div>
            </li>

            <li className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900">
                3
              </span>
              <div>
                <p className="font-semibold text-slate-900">Tambahkan file Index.html</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Klik tombol <strong>+ → HTML</strong> di panel kiri Apps Script, beri nama persis{' '}
                  <span className="font-mono text-xs">Index</span> (huruf besar I). Tempel seluruh
                  isi dari tab <strong>Index.html</strong>, lalu tekan <strong>Ctrl+S</strong> untuk
                  menyimpan.
                </p>
              </div>
            </li>

            <li className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900">
                4
              </span>
              <div>
                <p className="font-semibold text-slate-900">
                  Isi template otomatis (jika Google Sheet masih kosong)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Pilih fungsi{' '}
                  <span className="font-mono text-xs">setupTemplateDanDataAwal</span> di dropdown
                  toolbar Apps Script lalu klik <strong>Jalankan</strong>. Izinkan akses saat
                  diminta. Sheet 12 kolom beserta data {report.beds.length} bed akan dibuat otomatis
                  dengan header gabungan (merged cells) rapi.
                </p>
              </div>
            </li>

            <li className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900">
                5
              </span>
              <div>
                <p className="font-semibold text-slate-900">Deploy sebagai Web App</p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Klik <strong>Terapkan (Deploy) → Deployment baru → Jenis: Aplikasi web</strong>.
                  Setel <em>Jalankan sebagai</em> ke <strong>Saya</strong>, dan{' '}
                  <em>Yang memiliki akses</em> sesuai kebijakan RS (disarankan{' '}
                  <strong>Siapa saja di organisasi</strong> atau akun Google staf ICU). Salin URL
                  yang muncul untuk dibuka dari komputer ruang perawat atau ponsel.
                </p>
              </div>
            </li>
          </ol>

          <div className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
            Catatan keamanan multi-perawat: fungsi simpan di{' '}
            <span className="font-mono">Code.gs</span> sudah memakai{' '}
            <span className="font-mono">LockService.getScriptLock()</span> agar tidak terjadi
            bentrokan data saat dua perawat menyimpan operan di waktu bersamaan.
          </div>
        </div>
      )}
    </div>
  );
};
