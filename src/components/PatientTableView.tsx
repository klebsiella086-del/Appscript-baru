import React, { useMemo, useRef, useState } from 'react';
import { Download, Upload, Search, PencilLine } from 'lucide-react';
import { BedRecord, IcuReport, ShiftKey } from '../types/icu';
import {
  derivePatientStatus,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/helpers';
import { exportReportToCsv, importReportFromCsv, triggerDownload } from '../utils/csv';

interface PatientTableViewProps {
  report: IcuReport;
  onImportReport: (next: IcuReport) => void;
  onEditBed: (bed: BedRecord, shift?: ShiftKey) => void;
  onNotify: (msg: string) => void;
}

export const PatientTableView: React.FC<PatientTableViewProps> = ({
  report,
  onImportReport,
  onEditBed,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [hideEmpty, setHideEmpty] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.beds.filter((bed) => {
      const status = derivePatientStatus(bed);
      if (hideEmpty && status === 'kosong') return false;
      if (!q) return true;
      const hay = [
        bed.bedLabel,
        bed.nama,
        bed.rm,
        bed.umur,
        bed.diagnosa,
        bed.kategori,
        bed.agama,
        bed.dokter,
        bed.shifts.pagi.nurse,
        bed.shifts.siang.nurse,
        bed.shifts.malam.nurse,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [report.beds, search, hideEmpty]);

  const handleExportCsv = () => {
    const csv = exportReportToCsv(report);
    const filename = `${(report.reportTitle || 'LAPORAN_PASIEN_ICU')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .toUpperCase()}.csv`;
    triggerDownload(filename, csv, 'text/csv;charset=utf-8;');
    onNotify('File CSV format Google Sheets berhasil diunduh.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const parsed = importReportFromCsv(text, file.name);
        onImportReport(parsed);
      } catch (err) {
        onNotify(
          err instanceof Error
            ? err.message
            : 'Gagal membaca file CSV. Pastikan sesuai template 12 kolom.'
        );
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="space-y-4">
      {/* Action Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, RM, diagnosa, perawat..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none">
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => setHideEmpty(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            Sembunyikan bed kosong
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Impor CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV Sheets
          </button>
        </div>
      </div>

      {/* Spreadsheet Mirror Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="sticky left-0 z-10 w-20 bg-slate-50 px-3 py-3 border-r border-slate-200">
                  Bed
                </th>
                <th className="w-48 px-3 py-3">Pasien / RM / Umur</th>
                <th className="w-60 px-3 py-3">Diagnosa Medis</th>
                <th className="w-32 px-3 py-3">Kategori</th>
                <th className="w-44 px-3 py-3">DPJP</th>
                <th className="w-56 px-3 py-3 border-l border-slate-200">
                  Pagi · PJ: {report.pjShifts.pagi || '-'}
                </th>
                <th className="w-56 px-3 py-3 border-l border-slate-200">
                  Siang · PJ: {report.pjShifts.siang || '-'}
                </th>
                <th className="w-56 px-3 py-3 border-l border-slate-200">
                  Malam · PJ: {report.pjShifts.malam || '-'}
                </th>
                <th className="w-20 px-3 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((bed) => {
                const status = derivePatientStatus(bed);
                return (
                  <tr key={bed.id} className="align-top transition-colors hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-3 font-mono font-semibold tabular-nums text-slate-900">
                      <div>{bed.bedLabel}</div>
                      <div className={`mt-1 font-sans text-[11px] font-medium ${getStatusTextClass(status)}`}>
                        {getStatusLabel(status)}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      {bed.nama ? (
                        <>
                          <div className="font-semibold text-slate-900">{bed.nama}</div>
                          <div className="mt-0.5 font-mono tabular-nums text-slate-500">
                            RM {bed.rm || '-'}
                          </div>
                          <div className="mt-0.5 text-slate-500">
                            {bed.umur || '-'} · {bed.agama || '-'}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-400">Kosong</span>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      <div className="line-clamp-4 whitespace-pre-line leading-relaxed text-slate-700">
                        {bed.diagnosa || '-'}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-slate-700">{bed.kategori || '-'}</td>

                    <td className="px-3 py-3 text-slate-600">{bed.dokter || '-'}</td>

                    {(['pagi', 'siang', 'malam'] as ShiftKey[]).map((shift) => {
                      const note = bed.shifts[shift];
                      return (
                        <td
                          key={shift}
                          className="border-l border-slate-200 px-3 py-3"
                        >
                          {note.nurse || note.kondisi ? (
                            <>
                              <div className="font-medium text-slate-800">
                                {note.nurse || '-'}
                              </div>
                              <div className="mt-1 line-clamp-3 whitespace-pre-line leading-relaxed text-slate-600">
                                {note.kondisi || '-'}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onEditBed(bed)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-700 hover:text-teal-800"
                      >
                        <PencilLine className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Menampilkan <span className="font-mono tabular-nums">{filtered.length}</span> dari{' '}
        <span className="font-mono tabular-nums">{report.beds.length}</span> bed · Struktur ekspor
        CSV identik dengan template Google Sheets 12 kolom (A–L).
      </p>
    </div>
  );
};
