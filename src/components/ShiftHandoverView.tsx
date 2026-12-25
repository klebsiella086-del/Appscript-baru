import React, { useEffect, useState } from 'react';
import { Check, Copy, PencilLine, Save } from 'lucide-react';
import { BedRecord, IcuReport, ShiftKey } from '../types/icu';
import {
  buildWhatsappHandover,
  derivePatientStatus,
  getShiftHours,
  getShiftLabel,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/helpers';

interface ShiftHandoverViewProps {
  report: IcuReport;
  activeShift: ShiftKey;
  onShiftChange: (shift: ShiftKey) => void;
  onUpdatePjShift: (shift: ShiftKey, name: string) => void;
  onQuickSaveShift: (bedId: string, shift: ShiftKey, nurse: string, kondisi: string) => void;
  onEditBed: (bed: BedRecord, shift: ShiftKey) => void;
  onNotify: (msg: string) => void;
}

export const ShiftHandoverView: React.FC<ShiftHandoverViewProps> = ({
  report,
  activeShift,
  onShiftChange,
  onUpdatePjShift,
  onQuickSaveShift,
  onEditBed,
  onNotify,
}) => {
  const [pjInput, setPjInput] = useState(report.pjShifts[activeShift]);
  const [editingBedId, setEditingBedId] = useState<string | null>(null);
  const [draftNurse, setDraftNurse] = useState('');
  const [draftKondisi, setDraftKondisi] = useState('');
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    setPjInput(report.pjShifts[activeShift]);
  }, [activeShift, report.pjShifts]);

  const handleShiftSelect = (shift: ShiftKey) => {
    onShiftChange(shift);
    setPjInput(report.pjShifts[shift]);
    setEditingBedId(null);
  };

  const handleSavePj = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePjShift(activeShift, pjInput.trim());
  };

  const startInlineEdit = (bed: BedRecord) => {
    setEditingBedId(bed.id);
    setDraftNurse(bed.shifts[activeShift].nurse);
    setDraftKondisi(bed.shifts[activeShift].kondisi);
  };

  const handleSaveInline = (bedId: string) => {
    onQuickSaveShift(bedId, activeShift, draftNurse.trim(), draftKondisi.trim());
    setEditingBedId(null);
  };

  const handleCopyWhatsapp = async () => {
    const text = buildWhatsappHandover(report, activeShift);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      onNotify(`Format operan WhatsApp (${getShiftLabel(activeShift)}) disalin.`);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Izinkan akses clipboard di browser.');
    }
  };

  const filledCount = report.beds.filter(
    (b) => derivePatientStatus(b) !== 'kosong' && b.shifts[activeShift].kondisi.trim()
  ).length;
  const occupiedCount = report.beds.filter((b) => derivePatientStatus(b) !== 'kosong').length;

  return (
    <div className="space-y-6">
      {/* Shift Header & Controls */}
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
              {(['pagi', 'siang', 'malam'] as ShiftKey[]).map((shift) => (
                <button
                  key={shift}
                  type="button"
                  onClick={() => handleShiftSelect(shift)}
                  className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeShift === shift
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {getShiftLabel(shift)}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              {getShiftHours(activeShift)} · Terisi {filledCount} dari {occupiedCount} pasien
            </span>
          </div>

          <form onSubmit={handleSavePj} className="flex flex-wrap items-center gap-2 pt-1">
            <label htmlFor="pj-shift-input" className="text-xs font-medium text-slate-600">
              PJ Shift:
            </label>
            <input
              id="pj-shift-input"
              type="text"
              value={pjInput}
              onChange={(e) => setPjInput(e.target.value)}
              placeholder="Nama PJ Shift"
              className="w-48 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              Simpan PJ
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={handleCopyWhatsapp}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800"
        >
          {copiedWa ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copiedWa ? 'Tersalin' : 'Salin Operan WhatsApp'}
        </button>
      </div>

      {/* Handover List */}
      <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {report.beds.map((bed) => {
          const status = derivePatientStatus(bed);
          const note = bed.shifts[activeShift];
          const isEditing = editingBedId === bed.id;

          if (status === 'kosong') {
            return (
              <div
                key={bed.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 px-5 py-3 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="w-16 font-mono text-xs font-semibold tabular-nums text-slate-600">
                    Bed {bed.bedLabel}
                  </span>
                  <span className="text-xs text-slate-400">Kosong</span>
                </div>
                <button
                  type="button"
                  onClick={() => onEditBed(bed, activeShift)}
                  className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Isi pasien
                </button>
              </div>
            );
          }

          return (
            <div key={bed.id} className="px-5 py-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Bed & Patient column */}
                <div className="lg:col-span-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                      Bed {bed.bedLabel}
                    </span>
                    <span className={`text-xs font-semibold ${getStatusTextClass(status)}`}>
                      {getStatusLabel(status)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{bed.nama}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">RM {bed.rm || '-'}</span> ·{' '}
                    {bed.umur || '-'} · {bed.kategori || '-'}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-600">
                    Perawat:{' '}
                    <span className="font-medium text-slate-900">{note.nurse || '-'}</span>
                  </div>
                </div>

                {/* Condition / Inline Editor column */}
                <div className="lg:col-span-9">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <label
                          htmlFor={`nurse-${bed.id}`}
                          className="text-xs font-medium text-slate-700 sm:w-28"
                        >
                          Perawat Jaga
                        </label>
                        <input
                          id={`nurse-${bed.id}`}
                          type="text"
                          value={draftNurse}
                          onChange={(e) => setDraftNurse(e.target.value)}
                          placeholder="Nama perawat"
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 sm:max-w-xs focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                        />
                      </div>
                      <textarea
                        rows={6}
                        value={draftKondisi}
                        onChange={(e) => setDraftKondisi(e.target.value)}
                        placeholder="Tulis KU, kesadaran, oksigenasi/ventilator, dan rencana tindak lanjut..."
                        className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingBedId(null)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveInline(bed.id)}
                          className="rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                        >
                          Simpan Catatan
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {note.kondisi ? (
                          note.kondisi
                        ) : (
                          <span className="italic text-slate-400">
                            Belum ada catatan operan untuk {getShiftLabel(activeShift)}.
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startInlineEdit(bed)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:border-teal-700 hover:text-teal-800"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                          Edit Cepat
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
