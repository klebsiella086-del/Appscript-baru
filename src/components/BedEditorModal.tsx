import React, { useEffect, useMemo, useState } from 'react';
import { X, Trash2, Check } from 'lucide-react';
import {
  BedRecord,
  PatientStatus,
  SheetDropdownOptions,
  ShiftKey,
} from '../types/icu';
import {
  derivePatientStatus,
  extractDoctorsList,
  formatIdentityCell,
  getShiftHours,
  getShiftLabel,
} from '../utils/helpers';

interface BedEditorModalProps {
  bed: BedRecord | null;
  initialShift?: ShiftKey;
  dropdownOptions?: SheetDropdownOptions;
  allBeds?: BedRecord[];
  onClose: () => void;
  onSave: (updated: BedRecord) => void;
  onClearBed: (bedId: string) => void;
}

const DEFAULT_KATEGORI_OPTIONS = [
  'NEURO',
  'METABOLIK / PARU',
  'BEDAH',
  'KARDIO',
  'OBGYN',
  'ANAK',
];

const DEFAULT_AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
];

const CUSTOM_OPTION_VALUE = '__CUSTOM__';

function mergeUniqueOptions(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const item of list) {
      const clean = item.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

export const BedEditorModal: React.FC<BedEditorModalProps> = ({
  bed,
  initialShift = 'malam',
  dropdownOptions,
  allBeds = [],
  onClose,
  onSave,
  onClearBed,
}) => {
  const [activeShift, setActiveShift] = useState<ShiftKey>(initialShift);
  const [confirmClear, setConfirmClear] = useState(false);

  const [nama, setNama] = useState('');
  const [rm, setRm] = useState('');
  const [umur, setUmur] = useState('');
  const [kategori, setKategori] = useState('');
  const [agama, setAgama] = useState('');
  const [dokter, setDokter] = useState('');
  const [diagnosa, setDiagnosa] = useState('');
  const [manualStatus, setManualStatus] = useState<PatientStatus | ''>('');
  const [customKategori, setCustomKategori] = useState(false);
  const [customAgama, setCustomAgama] = useState(false);
  const [shifts, setShifts] = useState<BedRecord['shifts']>({
    pagi: { nurse: '', kondisi: '' },
    siang: { nurse: '', kondisi: '' },
    malam: { nurse: '', kondisi: '' },
  });

  const kategoriOptions = useMemo(
    () =>
      mergeUniqueOptions(
        dropdownOptions?.kategori || [],
        DEFAULT_KATEGORI_OPTIONS,
        allBeds.map((b) => b.kategori),
        bed?.kategori ? [bed.kategori] : []
      ),
    [dropdownOptions?.kategori, allBeds, bed?.kategori]
  );

  const agamaOptions = useMemo(
    () =>
      mergeUniqueOptions(
        dropdownOptions?.agama || [],
        DEFAULT_AGAMA_OPTIONS,
        allBeds.map((b) => b.agama),
        bed?.agama ? [bed.agama] : []
      ),
    [dropdownOptions?.agama, allBeds, bed?.agama]
  );

  const dokterOptions = useMemo(
    () =>
      mergeUniqueOptions(
        dropdownOptions?.dokter || [],
        allBeds.flatMap((b) => extractDoctorsList(b.dokter)),
        bed?.dokter ? extractDoctorsList(bed.dokter) : []
      ),
    [dropdownOptions?.dokter, allBeds, bed?.dokter]
  );

  const selectedDoctors = useMemo(() => extractDoctorsList(dokter), [dokter]);

  useEffect(() => {
    if (!bed) return;
    setActiveShift(initialShift);
    setConfirmClear(false);
    setNama(bed.nama);
    setRm(bed.rm);
    setUmur(bed.umur);
    setKategori(bed.kategori);
    setAgama(bed.agama);
    setDokter(bed.dokter);
    setDiagnosa(bed.diagnosa);
    setManualStatus(bed.manualStatus || '');
    setCustomKategori(false);
    setCustomAgama(false);
    setShifts({
      pagi: { ...bed.shifts.pagi },
      siang: { ...bed.shifts.siang },
      malam: { ...bed.shifts.malam },
    });
  }, [bed, initialShift]);

  useEffect(() => {
    if (!bed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bed, onClose]);

  if (!bed) return null;

  const autoStatus = derivePatientStatus({
    ...bed,
    nama,
    rm,
    umur,
    rawIdentity: formatIdentityCell(nama, rm, umur),
    manualStatus: undefined,
    shifts,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedNama = nama.trim();
    const updated: BedRecord = {
      ...bed,
      nama: cleanedNama,
      rm: rm.trim(),
      umur: umur.trim(),
      rawIdentity: cleanedNama ? formatIdentityCell(cleanedNama, rm, umur) : '',
      kategori: kategori.trim(),
      agama: agama.trim(),
      dokter: dokter.trim(),
      diagnosa: diagnosa.trim(),
      manualStatus: manualStatus ? (manualStatus as PatientStatus) : undefined,
      shifts: {
        pagi: { nurse: shifts.pagi.nurse.trim(), kondisi: shifts.pagi.kondisi.trim() },
        siang: { nurse: shifts.siang.nurse.trim(), kondisi: shifts.siang.kondisi.trim() },
        malam: { nurse: shifts.malam.nurse.trim(), kondisi: shifts.malam.kondisi.trim() },
      },
      updatedAt: new Date().toISOString(),
    };
    onSave(updated);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bed-editor-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="bed-editor-title" className="text-lg font-semibold text-slate-900">
              {bed.nama ? `Edit Data Bed ${bed.bedLabel}` : `Isi Pasien Baru — Bed ${bed.bedLabel}`}
            </h2>
            <p className="text-xs text-slate-500">
              Setelah klik Simpan Perubahan, Anda akan diminta konfirmasi sebelum data diperbarui di Google Sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {/* Identity */}
          <section>
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Identitas Pasien</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="edit-nama" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Nama Lengkap Pasien
                </label>
                <input
                  id="edit-nama"
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Tn. Ahmad Fauzi"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="edit-rm" className="mb-1.5 block text-xs font-medium text-slate-700">
                  No. Rekam Medis (RM)
                </label>
                <input
                  id="edit-rm"
                  type="text"
                  value={rm}
                  onChange={(e) => setRm(e.target.value)}
                  placeholder="020758"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="edit-umur" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Umur
                </label>
                <input
                  id="edit-umur"
                  type="text"
                  value={umur}
                  onChange={(e) => setUmur(e.target.value)}
                  placeholder="43 tahun"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div>
                <label htmlFor="edit-kategori" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Kategori Kasus
                </label>
                {customKategori ? (
                  <div className="flex gap-1.5">
                    <input
                      id="edit-kategori"
                      type="text"
                      value={kategori}
                      onChange={(e) => setKategori(e.target.value)}
                      placeholder="Ketik kategori..."
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomKategori(false)}
                      className="rounded-md border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      Pilih
                    </button>
                  </div>
                ) : (
                  <select
                    id="edit-kategori"
                    value={
                      kategoriOptions.some(
                        (opt) => opt.toLowerCase() === kategori.trim().toLowerCase()
                      )
                        ? kategoriOptions.find(
                            (opt) => opt.toLowerCase() === kategori.trim().toLowerCase()
                          ) || ''
                        : kategori.trim()
                          ? CUSTOM_OPTION_VALUE
                          : ''
                    }
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setCustomKategori(true);
                      } else {
                        setKategori(e.target.value);
                      }
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {kategoriOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION_VALUE}>+ Ketik manual lainnya...</option>
                  </select>
                )}
              </div>

              <div>
                <label htmlFor="edit-agama" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Agama
                </label>
                {customAgama ? (
                  <div className="flex gap-1.5">
                    <input
                      id="edit-agama"
                      type="text"
                      value={agama}
                      onChange={(e) => setAgama(e.target.value)}
                      placeholder="Ketik agama..."
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setCustomAgama(false)}
                      className="rounded-md border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      Pilih
                    </button>
                  </div>
                ) : (
                  <select
                    id="edit-agama"
                    value={
                      agamaOptions.some(
                        (opt) => opt.toLowerCase() === agama.trim().toLowerCase()
                      )
                        ? agamaOptions.find(
                            (opt) => opt.toLowerCase() === agama.trim().toLowerCase()
                          ) || ''
                        : agama.trim()
                          ? CUSTOM_OPTION_VALUE
                          : ''
                    }
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setCustomAgama(true);
                      } else {
                        setAgama(e.target.value);
                      }
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  >
                    <option value="">-- Pilih Agama --</option>
                    {agamaOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION_VALUE}>+ Ketik manual lainnya...</option>
                  </select>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="edit-dokter-select" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Dokter yang Merawat (DPJP)
                </label>
                <div className="space-y-2">
                  <select
                    id="edit-dokter-select"
                    value=""
                    onChange={(e) => {
                      const picked = e.target.value;
                      if (!picked) return;
                      const exists = selectedDoctors.some(
                        (d) => d.toLowerCase() === picked.toLowerCase()
                      );
                      if (!exists) {
                        setDokter([...selectedDoctors, picked].join(', '));
                      }
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  >
                    <option value="">
                      {dokterOptions.length > 0
                        ? '-- Pilih dari daftar DPJP untuk menambahkan --'
                        : '-- Belum ada daftar DPJP di dropdown Sheets --'}
                    </option>
                    {dokterOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>

                  {selectedDoctors.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDoctors.map((doc) => (
                        <span
                          key={doc}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-900"
                        >
                          {doc}
                          <button
                            type="button"
                            onClick={() =>
                              setDokter(
                                selectedDoctors
                                  .filter((d) => d.toLowerCase() !== doc.toLowerCase())
                                  .join(', ')
                              )
                            }
                            aria-label={`Hapus ${doc}`}
                            className="rounded p-0.5 text-teal-700 hover:bg-teal-100 hover:text-teal-950"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <input
                    id="edit-dokter"
                    type="text"
                    value={dokter}
                    onChange={(e) => setDokter(e.target.value)}
                    placeholder="Atau ketik manual (pisahkan koma): dr. Erwin SpAn, dr. Wiwit SpN"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-status" className="mb-1.5 block text-xs font-medium text-slate-700">
                  Status Pasien
                </label>
                <select
                  id="edit-status"
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as PatientStatus | '')}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                >
                  <option value="">Otomatis ({autoStatus})</option>
                  <option value="aktif">Dirawat</option>
                  <option value="baru">Pasien Baru (PB)</option>
                  <option value="pindah">Pindah Ruangan</option>
                  <option value="meninggal">Meninggal</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="edit-diagnosa" className="mb-1.5 block text-xs font-medium text-slate-700">
                Diagnosa Medis (Utama & Penyerta)
              </label>
              <textarea
                id="edit-diagnosa"
                rows={4}
                value={diagnosa}
                onChange={(e) => setDiagnosa(e.target.value)}
                placeholder="Diagnosa Utama: ...&#10;Diagnosa Penyerta: ..."
                className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>
          </section>

          {/* Shift Notes */}
          <section className="border-t border-slate-200 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Catatan Operan Per Shift</h3>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
                {(['pagi', 'siang', 'malam'] as ShiftKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveShift(key)}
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
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="edit-nurse"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Perawat {getShiftLabel(activeShift)} ({getShiftHours(activeShift)})
                  </label>
                  <input
                    id="edit-nurse"
                    type="text"
                    value={shifts[activeShift].nurse}
                    onChange={(e) =>
                      setShifts((prev) => ({
                        ...prev,
                        [activeShift]: { ...prev[activeShift], nurse: e.target.value },
                      }))
                    }
                    placeholder="Nama perawat jaga"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
                {activeShift !== 'pagi' && (
                  <button
                    type="button"
                    onClick={() => {
                      const prevKey: ShiftKey = activeShift === 'siang' ? 'pagi' : 'siang';
                      setShifts((prev) => ({
                        ...prev,
                        [activeShift]: {
                          ...prev[activeShift],
                          kondisi: prev[prevKey].kondisi,
                        },
                      }));
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
                  >
                    Salin catatan dari {activeShift === 'siang' ? 'Pagi' : 'Siang'}
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-kondisi"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Kondisi Pasien & Rencana Tindak Lanjut
                </label>
                <textarea
                  id="edit-kondisi"
                  rows={7}
                  value={shifts[activeShift].kondisi}
                  onChange={(e) =>
                    setShifts((prev) => ({
                      ...prev,
                      [activeShift]: { ...prev[activeShift], kondisi: e.target.value },
                    }))
                  }
                  placeholder="Perawatan hari ke ...&#10;&#10;KU: sakit berat, kesadaran: ...&#10;O2: ...&#10;&#10;Rencana:&#10;- ..."
                  className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            {bed.nama ? (
              confirmClear ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-red-700">
                    Yakin kosongkan Bed {bed.bedLabel}?
                  </span>
                  <button
                    type="button"
                    onClick={() => onClearBed(bed.id)}
                    className="inline-flex items-center gap-1 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-red-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Ya, Kosongkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 whitespace-nowrap shrink-0 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Kosongkan Bed
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
