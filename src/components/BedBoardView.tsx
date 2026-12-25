import React, { useMemo, useState } from 'react';
import { Search, Plus, PencilLine, RotateCcw } from 'lucide-react';
import { BedRecord, IcuReport, PatientStatus, ShiftKey } from '../types/icu';
import {
  derivePatientStatus,
  extractCareDay,
  extractOxygenSupport,
  extractPrimaryDiagnosis,
  getLatestShiftNote,
  getShiftLabel,
  getStatusLabel,
  getStatusTextClass,
  isOnVentilator,
} from '../utils/helpers';

interface BedBoardViewProps {
  report: IcuReport;
  activeShift: ShiftKey;
  onShiftChange: (shift: ShiftKey) => void;
  onEditBed: (bed: BedRecord, shift?: ShiftKey) => void;
}

export const BedBoardView: React.FC<BedBoardViewProps> = ({
  report,
  activeShift,
  onShiftChange,
  onEditBed,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PatientStatus | 'semua'>('semua');
  const [kategoriFilter, setKategoriFilter] = useState<string>('semua');

  const categories = useMemo(() => {
    const set = new Set<string>();
    report.beds.forEach((b) => {
      if (b.kategori.trim()) set.add(b.kategori.trim());
    });
    return Array.from(set).sort();
  }, [report.beds]);

  const stats = useMemo(() => {
    const total = report.beds.length;
    let terisi = 0;
    let kosong = 0;
    let baru = 0;
    let pindah = 0;
    let meninggal = 0;
    let ventilator = 0;

    report.beds.forEach((b) => {
      const st = derivePatientStatus(b);
      if (st === 'kosong') {
        kosong++;
      } else {
        terisi++;
        if (st === 'baru') baru++;
        if (st === 'pindah') pindah++;
        if (st === 'meninggal') meninggal++;
        if (st !== 'meninggal' && st !== 'pindah' && isOnVentilator(b)) {
          ventilator++;
        }
      }
    });

    const aktif = terisi - pindah - meninggal;
    const bor = total ? Math.round((terisi / total) * 100) : 0;
    return { total, terisi, aktif, kosong, baru, pindah, meninggal, ventilator, bor };
  }, [report.beds]);

  const filteredBeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.beds.filter((bed) => {
      const status = derivePatientStatus(bed);
      if (statusFilter !== 'semua' && status !== statusFilter) return false;
      if (kategoriFilter !== 'semua' && bed.kategori.trim() !== kategoriFilter) return false;
      if (!q) return true;
      const haystack = [
        bed.bedLabel,
        bed.nama,
        bed.rm,
        bed.umur,
        bed.diagnosa,
        bed.kategori,
        bed.dokter,
        bed.shifts[activeShift].nurse,
        bed.shifts[activeShift].kondisi,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [report.beds, search, statusFilter, kategoriFilter, activeShift]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('semua');
    setKategoriFilter('semua');
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-5">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Keterisian Bed (BOR)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.bor}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {stats.terisi} / {stats.total} bed
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Sedang Dirawat</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-teal-700">
              {stats.aktif}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {stats.baru} pasien baru
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">On Ventilator</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.ventilator}
            </span>
            <span className="text-xs text-slate-500">pasien aktif</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Bed Kosong</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {stats.kosong}
            </span>
            <span className="text-xs text-slate-500">siap terima pasien</span>
          </div>
        </div>

        <div className="col-span-2 p-4 sm:col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Pindah / Meninggal</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-amber-700">
              {stats.pindah}
            </span>
            <span className="text-sm text-slate-400">/</span>
            <span className="font-mono text-2xl font-semibold tabular-nums text-red-700">
              {stats.meninggal}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Shift Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
            {(['pagi', 'siang', 'malam'] as ShiftKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onShiftChange(key)}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeShift === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {getShiftLabel(key)}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">
            PJ Shift:{' '}
            <strong className="font-semibold text-slate-800">
              {report.pjShifts[activeShift] || '-'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari bed, nama, RM, DPJP..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            aria-label="Filter kategori"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          >
            <option value="semua">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PatientStatus | 'semua')}
            aria-label="Filter status pasien"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
          >
            <option value="semua">Semua Status</option>
            <option value="aktif">Dirawat</option>
            <option value="baru">Pasien Baru</option>
            <option value="kosong">Kosong</option>
            <option value="pindah">Pindah Ruangan</option>
            <option value="meninggal">Meninggal</option>
          </select>
        </div>
      </div>

      {/* Bed Cards Grid */}
      {filteredBeds.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">Tidak ada bed yang cocok dengan filter.</p>
          <p className="mt-1 text-xs text-slate-500">
            Coba ubah kata kunci pencarian atau tampilkan semua kategori dan status.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBeds.map((bed) => {
            const status = derivePatientStatus(bed);
            const statusLabel = getStatusLabel(status);
            const statusClass = getStatusTextClass(status);
            const shiftNote = bed.shifts[activeShift];
            const latest = getLatestShiftNote(bed);
            const displayNote = shiftNote.kondisi.trim()
              ? shiftNote
              : { nurse: shiftNote.nurse || latest.nurse, kondisi: latest.kondisi };
            const isFallback = !shiftNote.kondisi.trim() && Boolean(latest.kondisi);
            const careDay = extractCareDay(
              `${bed.shifts.malam.kondisi} ${bed.shifts.siang.kondisi} ${bed.shifts.pagi.kondisi}`
            );
            const oxygen = extractOxygenSupport(
              `${bed.diagnosa} ${bed.shifts.malam.kondisi} ${bed.shifts.siang.kondisi} ${bed.shifts.pagi.kondisi}`
            );

            if (status === 'kosong') {
              return (
                <article
                  key={bed.id}
                  className="flex min-h-[210px] flex-col justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 transition-colors hover:border-slate-400 hover:bg-white"
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-700">
                      Bed {bed.bedLabel}
                    </span>
                    <span className="text-xs font-medium text-slate-500">Kosong</span>
                  </div>

                  <div className="my-4">
                    <p className="text-sm font-medium text-slate-500">Bed tersedia</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {bed.isIso
                        ? 'Ruang isolasi ICU siap digunakan.'
                        : 'Siap menerima pasien baru dari UGD, OK, atau ruangan.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditBed(bed, activeShift)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-teal-700 hover:text-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Isi Pasien Baru
                  </button>
                </article>
              );
            }

            return (
              <article
                key={bed.id}
                className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
              >
                {/* Header */}
                <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                      Bed {bed.bedLabel}
                    </span>
                    {careDay && (
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {careDay}
                      </span>
                    )}
                  </div>
                  <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusClass}`}>
                    {statusLabel}
                  </span>
                </div>

                {/* Patient Identity */}
                <div className="mt-3">
                  <h3 className="text-base font-semibold leading-snug text-slate-900 truncate">
                    {bed.nama}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">RM {bed.rm || '-'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{bed.umur || '-'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{bed.kategori || '-'}</span>
                    {oxygen !== '-' && status !== 'meninggal' && status !== 'pindah' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">{oxygen}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Primary Diagnosis & DPJP */}
                <div className="mt-3 space-y-1 text-xs leading-relaxed text-slate-600">
                  <p className="line-clamp-2 text-slate-800">{extractPrimaryDiagnosis(bed.diagnosa)}</p>
                  <p className="truncate text-slate-500">DPJP: {bed.dokter || '-'}</p>
                </div>

                {/* Active Shift Summary */}
                <div className="mt-3 flex-1 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">
                      {getShiftLabel(activeShift)}
                      {shiftNote.nurse ? ` · ${shiftNote.nurse}` : ''}
                    </span>
                    {isFallback && latest.shift && (
                      <span className="text-[11px] text-slate-400">
                        Catatan dari {getShiftLabel(latest.shift)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                    {displayNote.kondisi || 'Belum ada catatan pada shift ini.'}
                  </p>
                </div>

                {/* Footer Action */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[11px] text-slate-400">{bed.agama || '-'}</span>
                  <button
                    type="button"
                    onClick={() => onEditBed(bed, activeShift)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:border-teal-700 hover:bg-teal-50/40 hover:text-teal-800"
                  >
                    <PencilLine className="h-3.5 w-3.5" />
                    Detail / Edit
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
