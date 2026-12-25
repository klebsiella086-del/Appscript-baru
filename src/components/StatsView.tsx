import React, { useMemo } from 'react';
import { IcuReport } from '../types/icu';
import {
  derivePatientStatus,
  extractDoctorsList,
  extractOxygenSupport,
} from '../utils/helpers';

interface StatsViewProps {
  report: IcuReport;
}

export const StatsView: React.FC<StatsViewProps> = ({ report }) => {
  const analytics = useMemo(() => {
    const totalBeds = report.beds.length;
    const statusCounts = {
      aktif: 0,
      baru: 0,
      pindah: 0,
      meninggal: 0,
      kosong: 0,
    };
    const categoryMap = new Map<string, number>();
    const oxygenMap = new Map<string, number>();
    const doctorMap = new Map<string, number>();
    const religionMap = new Map<string, number>();

    let occupied = 0;

    report.beds.forEach((bed) => {
      const status = derivePatientStatus(bed);
      statusCounts[status]++;
      if (status === 'kosong') return;
      occupied++;

      const cat = bed.kategori.trim() || 'Belum Dikategorikan';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

      const rel = bed.agama.trim() || 'Tidak Tercatat';
      religionMap.set(rel, (religionMap.get(rel) || 0) + 1);

      if (status !== 'meninggal' && status !== 'pindah') {
        const ox = extractOxygenSupport(
          `${bed.diagnosa} ${bed.shifts.malam.kondisi} ${bed.shifts.siang.kondisi} ${bed.shifts.pagi.kondisi}`
        );
        const oxLabel = ox === '-' ? 'Observasi / Lainnya' : ox;
        oxygenMap.set(oxLabel, (oxygenMap.get(oxLabel) || 0) + 1);
      }

      extractDoctorsList(bed.dokter).forEach((doc) => {
        doctorMap.set(doc, (doctorMap.get(doc) || 0) + 1);
      });
    });

    const sortDesc = (map: Map<string, number>) =>
      Array.from(map.entries()).sort((a, b) => b[1] - a[1]);

    const bor = totalBeds ? Math.round((occupied / totalBeds) * 100) : 0;

    return {
      totalBeds,
      occupied,
      bor,
      statusCounts,
      categories: sortDesc(categoryMap),
      oxygen: sortDesc(oxygenMap),
      doctors: sortDesc(doctorMap).slice(0, 10),
      religions: sortDesc(religionMap),
    };
  }, [report.beds]);

  const maxCat = analytics.categories[0]?.[1] || 1;
  const maxOx = analytics.oxygen[0]?.[1] || 1;
  const maxDoc = analytics.doctors[0]?.[1] || 1;

  return (
    <div className="space-y-6">
      {/* Top Overview Grid */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Bed Occupancy Rate (BOR)</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {analytics.bor}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.occupied} dari {analytics.totalBeds} bed tercatat
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Pasien Aktif Rawat</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-teal-700">
            {analytics.statusCounts.aktif + analytics.statusCounts.baru}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Termasuk {analytics.statusCounts.baru} pasien baru (PB)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Pindah / Meninggal</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {analytics.statusCounts.pindah}{' '}
            <span className="text-lg font-normal text-slate-400">/</span>{' '}
            {analytics.statusCounts.meninggal}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tercatat pada laporan shift ini</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Bed Kosong Tersedia</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {analytics.statusCounts.kosong}
          </div>
          <div className="mt-1 text-xs text-slate-500">Termasuk ruang isolasi kosong</div>
        </div>
      </div>

      {/* Distribution Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Distribusi Kategori Kasus</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Berdasarkan {analytics.occupied} pasien tercatat pada laporan saat ini.
          </p>
          <div className="mt-5 space-y-4">
            {analytics.categories.map(([label, count]) => {
              const pct = Math.round((count / Math.max(analytics.occupied, 1)) * 100);
              return (
                <div key={label}>
                  <div className="mb-1.5 flex items-baseline justify-between text-xs">
                    <span className="font-medium text-slate-800">{label}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {count} pasien ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded bg-slate-100">
                    <div
                      className="h-full rounded bg-teal-700"
                      style={{ width: `${Math.round((count / maxCat) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Oxygen / Ventilation Support */}
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Dukungan Oksigenasi Pasien Aktif</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Terdeteksi otomatis dari catatan diagnosa dan kondisi shift terbaru.
          </p>
          <div className="mt-5 space-y-4">
            {analytics.oxygen.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada pasien aktif tercatat.</p>
            ) : (
              analytics.oxygen.map(([label, count]) => (
                <div key={label}>
                  <div className="mb-1.5 flex items-baseline justify-between text-xs">
                    <span className="font-medium text-slate-800">{label}</span>
                    <span className="font-mono tabular-nums text-slate-600">{count} pasien</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded bg-slate-100">
                    <div
                      className="h-full rounded bg-slate-700"
                      style={{ width: `${Math.round((count / maxOx) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* DPJP Load */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-900">Beban Pasien per Dokter (DPJP)</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            10 dokter yang paling banyak tercantum sebagai DPJP atau tim rawat bersama.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
            {analytics.doctors.map(([doc, count]) => (
              <div key={doc}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-800">{doc}</span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {count} bed
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded bg-slate-100">
                  <div
                    className="h-full rounded bg-teal-600"
                    style={{ width: `${Math.round((count / maxDoc) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
