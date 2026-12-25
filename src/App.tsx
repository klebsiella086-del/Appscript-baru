import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  LayoutGrid,
  ClipboardList,
  Table2,
  BarChart3,
  FileCode2,
  Menu,
  X,
  Download,
  RefreshCw,
  FolderPlus,
  ExternalLink,
  LogOut,
  FileSpreadsheet,
  CalendarClock,
  Link2,
  FilePlus2,
} from 'lucide-react';
import {
  ActiveTab,
  BedRecord,
  IcuReport,
  SheetDropdownOptions,
  ShiftKey,
} from './types/icu';
import { createBlankTemplateReport } from './data/initialReport';
import { exportReportToCsv, triggerDownload } from './utils/csv';
import { derivePatientStatus, getCurrentRunningShift } from './utils/helpers';
import {
  clearAccessToken,
  formatAuthErrorMessage,
  googleSignIn,
  googleSignInRedirect,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  DriveSheetFile,
  GoogleApiError,
  MasterTemplateRef,
  NewTabCarryOverMode,
  SheetTabMeta,
  buildCarryOverReport,
  clearSingleBedRow,
  createMonthlyFromTemplate,
  createMonthlySpreadsheet,
  duplicateSheetNextToCurrent,
  getMonthKey,
  getMonthLabelFromKey,
  getMonthlyTitle,
  listMonthlyIcuSpreadsheets,
  readMonthlySpreadsheet,
  updatePjShiftCell,
  updateShiftCellsOnly,
  updateSingleBedRow,
  writeReportValuesOnly,
} from './services/googleSheetsService';
import { BedBoardView } from './components/BedBoardView';
import { ShiftHandoverView } from './components/ShiftHandoverView';
import { PatientTableView } from './components/PatientTableView';
import { StatsView } from './components/StatsView';
import { AppsScriptView } from './components/AppsScriptView';
import { BedEditorModal } from './components/BedEditorModal';
import { GoogleAuthScreen } from './components/GoogleAuthScreen';
import {
  ConfirmActionModal,
  ConfirmRequest,
} from './components/ConfirmActionModal';
import { NewMonthModal } from './components/NewMonthModal';
import { NewSheetTabModal } from './components/NewSheetTabModal';
import { TemplateSettingsModal } from './components/TemplateSettingsModal';

const TEMPLATE_STORAGE_KEY = 'sim_icu_master_template_v1';

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'beranda', label: 'Papan Bed', icon: LayoutGrid },
  { id: 'operan', label: 'Operan Jaga', icon: ClipboardList },
  { id: 'tabel', label: 'Tabel Laporan', icon: Table2 },
  { id: 'statistik', label: 'Statistik', icon: BarChart3 },
  { id: 'appscript', label: 'Apps Script', icon: FileCode2 },
];

const VIEW_TITLES: Record<ActiveTab, { heading: string; description: string }> = {
  beranda: {
    heading: 'Papan Bed ICU',
    description: 'Terhubung langsung ke Google Sheets — warna, format & dropdown tetap utuh.',
  },
  operan: {
    heading: 'Operan Jaga',
    description: 'Kelola PJ Shift, perawat penanggung jawab, dan format serah terima WhatsApp.',
  },
  tabel: {
    heading: 'Tabel Laporan 12 Kolom',
    description: 'Tampilan spreadsheet lengkap beserta impor dan ekspor CSV untuk Google Sheets.',
  },
  statistik: {
    heading: 'Statistik Unit ICU',
    description: 'Ringkasan BOR, kategori kasus, dukungan oksigenasi, dan beban DPJP.',
  },
  appscript: {
    heading: 'Kode Google Apps Script',
    description: 'Cadangan kode Code.gs & Index.html jika Anda ingin deploy mandiri di dalam Google Sheets.',
  },
};

function loadSavedTemplate(): MasterTemplateRef | null {
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterTemplateRef;
    if (!parsed?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  // Auth state (default signed-out gate per Workspace Integration guidelines)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // Google Drive / Sheets state
  const [files, setFiles] = useState<DriveSheetFile[]>([]);
  const [activeFile, setActiveFile] = useState<DriveSheetFile | null>(null);
  const [tabs, setTabs] = useState<SheetTabMeta[]>([]);
  const [activeTabMeta, setActiveTabMeta] = useState<SheetTabMeta | null>(null);
  const [dropdownOptions, setDropdownOptions] = useState<SheetDropdownOptions>({
    kategori: [],
    agama: [],
    dokter: [],
  });
  const [masterTemplate, setMasterTemplate] = useState<MasterTemplateRef | null>(
    loadSavedTemplate
  );
  const [report, setReport] = useState<IcuReport | null>(null);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // UI state (activeShift automatically matches the shift currently running right now)
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [activeShift, setActiveShift] = useState<ShiftKey>(() => getCurrentRunningShift());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<BedRecord | null>(null);
  const [editingShift, setEditingShift] = useState<ShiftKey>(() => getCurrentRunningShift());
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [newMonthModalOpen, setNewMonthModalOpen] = useState(false);
  const [newSheetTabModalOpen, setNewSheetTabModalOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const currentMonthKey = useMemo(() => getMonthKey(new Date()), []);

  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const handleSaveTemplate = (tpl: MasterTemplateRef | null) => {
    setMasterTemplate(tpl);
    try {
      if (tpl) {
        window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(tpl));
        notify(`Template acuan disetel ke "${tpl.name}".`);
      } else {
        window.localStorage.removeItem(TEMPLATE_STORAGE_KEY);
        notify('Template acuan dihapus.');
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleApiError = useCallback((err: unknown, fallbackMessage: string) => {
    if (err instanceof GoogleApiError && err.status === 401) {
      clearAccessToken();
      setToken(null);
      setNeedsAuth(true);
      setAuthNotice(
        'Sesi Google Anda berakhir. Silakan masuk kembali untuk melanjutkan sinkronisasi.'
      );
      return;
    }
    const msg = err instanceof Error ? err.message : fallbackMessage;
    setSyncError(msg);
    notify(msg);
  }, []);

  const openSpreadsheet = useCallback(
    async (
      accessToken: string,
      file: DriveSheetFile,
      preferredSheetTitle?: string
    ) => {
      setIsLoadingReport(true);
      setSyncError(null);
      try {
        const res = await readMonthlySpreadsheet(
          accessToken,
          file.id,
          preferredSheetTitle
        );
        setActiveFile(file);
        setReport(res.report);
        setTabs(res.tabs);
        setDropdownOptions(res.dropdownOptions);
        setActiveTabMeta(
          res.tabs.find((t) => t.title === res.sheetTitle) || res.tabs[0] || null
        );
      } catch (err) {
        handleApiError(err, 'Gagal membaca isi spreadsheet dari Google Sheets.');
      } finally {
        setIsLoadingReport(false);
      }
    },
    [handleApiError]
  );

  const refreshDriveFiles = useCallback(
    async (
      accessToken: string,
      preferredFileId?: string,
      preferredSheetTitle?: string
    ) => {
      setIsLoadingFiles(true);
      setSyncError(null);
      try {
        const list = await listMonthlyIcuSpreadsheets(accessToken);
        setFiles(list);

        if (list.length === 0) {
          // If user linked a Master Template URL outside Drive search scope, open it directly
          if (masterTemplate) {
            await openSpreadsheet(
              accessToken,
              {
                id: masterTemplate.id,
                name: masterTemplate.name,
                webViewLink: masterTemplate.webViewLink,
              },
              preferredSheetTitle
            );
            return;
          }
          setActiveFile(null);
          setReport(null);
          setTabs([]);
          setActiveTabMeta(null);
          return;
        }

        const chosen =
          (preferredFileId && list.find((f) => f.id === preferredFileId)) ||
          list.find((f) => f.monthKey === currentMonthKey) ||
          list[0];

        await openSpreadsheet(accessToken, chosen, preferredSheetTitle);
      } catch (err) {
        handleApiError(err, 'Gagal memuat daftar file laporan dari Google Drive.');
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [currentMonthKey, handleApiError, masterTemplate, openSpreadsheet]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken, fromRedirect) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        if (fromRedirect) {
          void refreshDriveFiles(accessToken);
        }
      },
      (notice) => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        if (notice) setAuthNotice(notice);
      }
    );
    return unsubscribe;
  }, [refreshDriveFiles]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        await refreshDriveFiles(result.accessToken);
      }
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setAuthNotice(formatAuthErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      await googleSignInRedirect();
    } catch (err) {
      console.error('Google redirect sign-in failed:', err);
      setAuthNotice(formatAuthErrorMessage(err));
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setFiles([]);
    setActiveFile(null);
    setTabs([]);
    setActiveTabMeta(null);
    setDropdownOptions({ kategori: [], agama: [], dokter: [] });
    setReport(null);
    setNeedsAuth(true);
    setConfirmRequest(null);
    setNewMonthModalOpen(false);
    setNewSheetTabModalOpen(false);
    setTemplateModalOpen(false);
  };

  const handleOpenEdit = (bed: BedRecord, shift?: ShiftKey) => {
    setEditingShift(shift || activeShift);
    setEditingBed(bed);
  };

  /**
   * Value-only single bed row update — preserves 100% of colors, borders, merges, and dropdowns.
   */
  const handleSaveBed = (updated: BedRecord) => {
    if (!token || !activeFile || !report) {
      notify('Pilih atau buat file Google Sheets terlebih dahulu.');
      return;
    }

    const rowIdx = report.beds.findIndex((b) => b.id === updated.id);
    const rowNumber =
      updated.rowNumber || (report.dataStartRow || 8) + Math.max(0, rowIdx);

    setConfirmRequest({
      title: `Simpan perubahan Bed ${updated.bedLabel}?`,
      description: updated.nama
        ? `Hanya isi nilai baris Bed ${updated.bedLabel} (${updated.nama}) yang diperbarui. Warna, border, dan dropdown di Google Sheets tetap utuh.`
        : `Hanya isi nilai baris Bed ${updated.bedLabel} yang diperbarui di Google Sheets.`,
      detail: `File: ${activeFile.name} · Tab: ${report.sheetName} · Baris ${rowNumber}`,
      confirmLabel: 'Simpan ke Sheets',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          await updateSingleBedRow(
            token,
            activeFile.id,
            report.sheetName,
            rowNumber,
            updated
          );
          setReport((prev) =>
            prev
              ? {
                  ...prev,
                  beds: prev.beds.map((b) =>
                    b.id === updated.id ? { ...updated, rowNumber } : b
                  ),
                  lastSavedAt: new Date().toISOString(),
                }
              : prev
          );
          setEditingBed(null);
          setConfirmRequest(null);
          notify(`Bed ${updated.bedLabel} tersimpan (format & dropdown tetap utuh).`);
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal menyimpan perubahan ke Google Sheets.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Value-only clear for B{row}:L{row} — keeps bed number, colors, borders, and dropdowns intact!
   */
  const handleClearBed = (bedId: string) => {
    if (!token || !activeFile || !report) return;
    const rowIdx = report.beds.findIndex((b) => b.id === bedId);
    const target = report.beds[rowIdx];
    if (!target) return;
    const rowNumber =
      target.rowNumber || (report.dataStartRow || 8) + Math.max(0, rowIdx);

    setConfirmRequest({
      title: `Kosongkan Bed ${target.bedLabel}?`,
      description: `Hanya isi sel pasien ${target.nama || '-'} dan catatan shift (kolom B–L) yang dihapus. Nomor bed, warna sel, border, dan dropdown tetap utuh.`,
      detail: `File: ${activeFile.name} · Tab: ${report.sheetName} · Baris ${rowNumber}`,
      destructive: true,
      confirmLabel: 'Kosongkan di Sheets',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          await clearSingleBedRow(token, activeFile.id, report.sheetName, rowNumber);
          setReport((prev) =>
            prev
              ? {
                  ...prev,
                  beds: prev.beds.map((b) =>
                    b.id === bedId
                      ? {
                          ...b,
                          rawIdentity: '',
                          nama: '',
                          rm: '',
                          umur: '',
                          diagnosa: '',
                          kategori: '',
                          agama: '',
                          dokter: '',
                          manualStatus: undefined,
                          shifts: {
                            pagi: { nurse: '', kondisi: '' },
                            siang: { nurse: '', kondisi: '' },
                            malam: { nurse: '', kondisi: '' },
                          },
                          updatedAt: new Date().toISOString(),
                        }
                      : b
                  ),
                  lastSavedAt: new Date().toISOString(),
                }
              : prev
          );
          setEditingBed(null);
          setConfirmRequest(null);
          notify(`Bed ${target.bedLabel} dikosongkan (warna & dropdown tetap utuh).`);
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal mengosongkan bed di Google Sheets.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Value-only update for PJ SHIFT cell (G6, I6, or K6).
   */
  const handleUpdatePjShift = (shift: ShiftKey, name: string) => {
    if (!token || !activeFile || !report) return;
    const pjRow = report.pjRowNumber || 6;

    setConfirmRequest({
      title: `Perbarui PJ Shift ${shift.toUpperCase()}?`,
      description: `Hanya sel PJ SHIFT pada baris ${pjRow} yang diubah menjadi "PJ SHIFT : ${name}". Format header tetap utuh.`,
      detail: `File: ${activeFile.name} · Tab: ${report.sheetName}`,
      confirmLabel: 'Simpan ke Sheets',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          await updatePjShiftCell(
            token,
            activeFile.id,
            report.sheetName,
            pjRow,
            shift,
            name
          );
          setReport((prev) =>
            prev
              ? {
                  ...prev,
                  pjShifts: { ...prev.pjShifts, [shift]: name },
                  lastSavedAt: new Date().toISOString(),
                }
              : prev
          );
          setConfirmRequest(null);
          notify('PJ Shift tersimpan ke Google Sheets.');
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal memperbarui PJ Shift di Google Sheets.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Value-only update for a single shift's NURSE + KONDISI PASIEN cells.
   */
  const handleQuickSaveShift = (
    bedId: string,
    shift: ShiftKey,
    nurse: string,
    kondisi: string
  ) => {
    if (!token || !activeFile || !report) return;
    const rowIdx = report.beds.findIndex((b) => b.id === bedId);
    const target = report.beds[rowIdx];
    if (!target) return;
    const rowNumber =
      target.rowNumber || (report.dataStartRow || 8) + Math.max(0, rowIdx);

    setConfirmRequest({
      title: `Simpan operan ${shift.toUpperCase()} Bed ${target.bedLabel}?`,
      description: `Hanya sel Perawat dan Kondisi Pasien pada shift ${shift.toUpperCase()} yang diperbarui. Format & dropdown tetap utuh.`,
      detail: `File: ${activeFile.name} · Baris ${rowNumber} · Perawat: ${nurse || '-'}`,
      confirmLabel: 'Simpan ke Sheets',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          await updateShiftCellsOnly(
            token,
            activeFile.id,
            report.sheetName,
            rowNumber,
            shift,
            nurse,
            kondisi
          );
          setReport((prev) =>
            prev
              ? {
                  ...prev,
                  beds: prev.beds.map((b) =>
                    b.id === bedId
                      ? {
                          ...b,
                          shifts: { ...b.shifts, [shift]: { nurse, kondisi } },
                          updatedAt: new Date().toISOString(),
                        }
                      : b
                  ),
                  lastSavedAt: new Date().toISOString(),
                }
              : prev
          );
          setConfirmRequest(null);
          notify(`Catatan operan Bed ${target.bedLabel} tersimpan.`);
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal menyimpan catatan operan ke Google Sheets.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Value-only CSV import update (never clears headers, colors, merges, or dropdowns).
   */
  const handleImportReport = (next: IcuReport) => {
    if (!token || !activeFile) {
      setNewMonthModalOpen(true);
      notify('Buat atau pilih file Google Sheets terlebih dahulu.');
      return;
    }

    setConfirmRequest({
      title: 'Perbarui nilai Google Sheets dari file CSV?',
      description: `Hanya nilai judul (B1), PJ Shift, dan ${next.beds.length} baris bed yang diperbarui pada "${activeFile.name}". Warna, border, merged header, dan dropdown asli tetap utuh.`,
      detail: `File: ${activeFile.name} · ${next.beds.length} bed`,
      destructive: true,
      confirmLabel: 'Perbarui Nilai',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          const mergedReport: IcuReport = {
            ...next,
            pjRowNumber: report?.pjRowNumber || next.pjRowNumber || 6,
            dataStartRow: report?.dataStartRow || next.dataStartRow || 8,
          };
          const sheetTitle = await writeReportValuesOnly(
            token,
            activeFile.id,
            mergedReport
          );
          const fresh = await readMonthlySpreadsheet(token, activeFile.id, sheetTitle);
          setReport({ ...fresh.report, sheetName: sheetTitle });
          setTabs(fresh.tabs);
          setActiveTabMeta(
            fresh.tabs.find((t) => t.title === sheetTitle) || fresh.tabs[0] || null
          );
          setConfirmRequest(null);
          notify(`Berhasil memperbarui ${next.beds.length} bed (warna & dropdown tetap utuh).`);
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal memperbarui Google Sheets dari CSV.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Duplicates the active sheet tab RIGHT NEXT to it (e.g. next date), preserving 100% of
   * colors, borders, merged headers, formulas, column widths, row heights, and dropdowns.
   */
  const handleCreateNextDayTab = (
    newSheetName: string,
    mode: NewTabCarryOverMode
  ) => {
    if (!token || !activeFile || !activeTabMeta || !report) return;
    const modeDesc =
      mode === 'carry_over'
        ? 'Pasien aktif tetap dibawa; pasien pindah/meninggal, PJ Shift, dan catatan operan dikosongkan.'
        : mode === 'blank'
          ? 'Seluruh pasien & shift dikosongkan; nomor bed, warna & dropdown tetap utuh.'
          : 'Seluruh isi pasien dan catatan shift disalin persis apa adanya.';

    setNewSheetTabModalOpen(false);
    setConfirmRequest({
      title: `Tambah sheet "${newSheetName}" di sebelah "${activeTabMeta.title}"?`,
      description: `Menduplikasi format tab "${activeTabMeta.title}" persis di samping kanannya (warna, border, merge, dan dropdown tetap utuh). ${modeDesc}`,
      detail: `File: ${activeFile.name} · Tab baru: ${newSheetName}`,
      confirmLabel: 'Buat Sheet Baru',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          const res = await duplicateSheetNextToCurrent({
            token,
            spreadsheetId: activeFile.id,
            sourceSheetId: activeTabMeta.sheetId,
            sourceIndex: activeTabMeta.index,
            newSheetName,
            carryOverMode: mode,
            sourceReport: report,
          });
          setReport(res.report);
          setTabs(res.tabs);
          setDropdownOptions(res.dropdownOptions);
          setActiveTabMeta(
            res.tabs.find((t) => t.title === res.sheetTitle) || res.tabs[0] || null
          );
          setConfirmRequest(null);
          notify(`Sheet "${res.sheetTitle}" berhasil ditambahkan di samping "${activeTabMeta.title}".`);
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal menambahkan sheet tanggal baru.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  /**
   * Creates a new monthly Google Sheet by COPYING the Master Template (or active monthly file)
   * so 100% of colors, borders, merged cells, and dropdown data validations stay IDENTICAL!
   */
  const handleCreateMonthFile = (
    monthKey: string,
    carryOver: boolean
  ) => {
    if (!token) return;
    const targetTitle = getMonthlyTitle(monthKey);
    const existing = files.find((f) => f.monthKey === monthKey);
    const sourceTemplateId = masterTemplate?.id || activeFile?.id || null;
    const sourceTemplateName = masterTemplate?.name || activeFile?.name || null;

    setNewMonthModalOpen(false);
    setConfirmRequest({
      title: `Buat file "${targetTitle}"?`,
      description: sourceTemplateId
        ? `Menyalin seluruh warna, border, merged header, dan dropdown persis dari "${sourceTemplateName}"${
            existing ? ` (file ${getMonthLabelFromKey(monthKey)} sudah ada, akan dibuat salinan baru)` : ''
          }. ${
            carryOver
              ? 'Pasien aktif tetap dibawa dan catatan shift dikosongkan.'
              : 'Seluruh baris pasien & shift dikosongkan mengikuti template terbaru.'
          }`
        : `Membuat file Google Sheets baru 12 kolom di folder "Laporan Pasien ICU" lengkap dengan format template dan dropdown.`,
      detail: `Folder Drive: Laporan Pasien ICU · File: ${targetTitle}`,
      confirmLabel: 'Buat File Baru',
      onConfirm: async () => {
        setIsMutating(true);
        setSyncError(null);
        try {
          const baseReport = buildCarryOverReport(report, monthKey, carryOver);

          if (sourceTemplateId) {
            const result = await createMonthlyFromTemplate({
              token,
              templateFileId: sourceTemplateId,
              monthKey,
              reportData: baseReport,
            });
            setFiles((prev) => [result.file, ...prev]);
            setActiveFile(result.file);
            setReport(result.report);
            const freshNew = await readMonthlySpreadsheet(
              token,
              result.file.id,
              result.report.sheetName
            );
            setTabs(freshNew.tabs);
            setDropdownOptions(freshNew.dropdownOptions);
            setActiveTabMeta(
              freshNew.tabs.find((t) => t.title === freshNew.sheetTitle) ||
                freshNew.tabs[0] ||
                null
            );
            setConfirmRequest(null);
            notify(
              `File "${result.file.name}" berhasil dibuat dengan warna, format & dropdown identik.`
            );
          } else {
            const created = await createMonthlySpreadsheet(
              token,
              monthKey,
              baseReport
            );
            const freshNew = await readMonthlySpreadsheet(token, created.id);
            setFiles((prev) => [created, ...prev]);
            setActiveFile(created);
            setReport(freshNew.report);
            setTabs(freshNew.tabs);
            setDropdownOptions(freshNew.dropdownOptions);
            setActiveTabMeta(freshNew.tabs[0] || null);
            setConfirmRequest(null);
            notify(`File "${created.name}" berhasil dibuat di Google Drive.`);
          }
        } catch (err) {
          setConfirmRequest(null);
          handleApiError(err, 'Gagal membuat file spreadsheet baru di Google Drive.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleExportCsv = () => {
    if (!report) return;
    const csv = exportReportToCsv(report);
    const filename = `${(report.reportTitle || 'LAPORAN_PASIEN_ICU')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .toUpperCase()}.csv`;
    triggerDownload(filename, csv, 'text/csv;charset=utf-8;');
    notify('File CSV cadangan berhasil diunduh.');
  };

  const activePatientsCount = useMemo(() => {
    if (!report) return 0;
    return report.beds.filter((b) => {
      const st = derivePatientStatus(b);
      return st === 'aktif' || st === 'baru';
    }).length;
  }, [report]);

  const hasCurrentMonthFile = useMemo(
    () => files.some((f) => f.monthKey === currentMonthKey),
    [files, currentMonthKey]
  );

  const monthRolloverNeeded = Boolean(
    activeFile &&
      activeFile.monthKey &&
      activeFile.monthKey !== currentMonthKey &&
      !hasCurrentMonthFile
  );

  const effectiveTemplateName = masterTemplate?.name || activeFile?.name || undefined;

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
          Memeriksa koneksi Google Sheets...
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <GoogleAuthScreen
        onSignIn={handleSignIn}
        onSignInRedirect={handleSignInRedirect}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const currentMeta = VIEW_TITLES[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SIM-ICU
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="font-medium text-slate-900 truncate">
            {user?.displayName || 'Akun Google'}
          </div>
          <div className="mt-0.5 truncate text-slate-500">{user?.email || '-'}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar akun
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap shrink-0">
                Google Sheets
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentMeta.heading}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {report && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => setNewMonthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-teal-800"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              File Bulan Baru
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {/* Active Google Sheet & Master Template Bar */}
          <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-teal-700" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-slate-500">
                    <span>File Google Sheets aktif</span>
                    {masterTemplate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700">
                          Template warna &amp; dropdown: {masterTemplate.name}
                        </span>
                      </>
                    )}
                  </div>
                  {files.length > 0 ? (
                    <select
                      value={activeFile?.id || ''}
                      onChange={(e) => {
                        const next = files.find((f) => f.id === e.target.value);
                        if (next && token) void openSpreadsheet(token, next);
                      }}
                      aria-label="Pilih file bulanan Google Sheets"
                      className="mt-0.5 max-w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      {files.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  ) : activeFile ? (
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {activeFile.name}
                    </div>
                  ) : (
                    <div className="text-sm font-medium text-slate-500">
                      {isLoadingFiles ? 'Memuat daftar file...' : 'Belum ada file di Google Drive'}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                >
                  <Link2 className="h-3.5 w-3.5 text-teal-700" />
                  {masterTemplate ? 'Edit Template' : 'Atur Template Master'}
                </button>
                {activeFile?.webViewLink && (
                  <a
                    href={activeFile.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka di Sheets
                  </a>
                )}
                <button
                  type="button"
                  disabled={isLoadingFiles || isLoadingReport}
                  onClick={() =>
                    token &&
                    void refreshDriveFiles(token, activeFile?.id, activeTabMeta?.title)
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      isLoadingFiles || isLoadingReport ? 'animate-spin' : ''
                    }`}
                  />
                  Muat Ulang
                </button>
              </div>
            </div>

            {/* Sheet Tabs / Tanggal Switcher & Next-Day Tab Creator */}
            {activeFile && tabs.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <span className="text-[11px] font-medium text-slate-500 mr-1 whitespace-nowrap">
                  Sheet / Tanggal:
                </span>
                <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
                  {tabs.map((tab) => {
                    const isSelected = activeTabMeta?.sheetId === tab.sheetId;
                    return (
                      <button
                        key={tab.sheetId}
                        type="button"
                        disabled={isLoadingReport}
                        onClick={() => {
                          if (!token || !activeFile || isSelected) return;
                          void openSpreadsheet(token, activeFile, tab.title);
                        }}
                        className={`rounded-md border px-2.5 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                          isSelected
                            ? 'border-teal-700 bg-teal-50 font-semibold text-teal-900'
                            : 'border-slate-200 bg-slate-50 font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {tab.title}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={isMutating || isLoadingReport || !report}
                    onClick={() => setNewSheetTabModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-dashed border-teal-600 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 whitespace-nowrap shrink-0 transition-colors hover:bg-teal-50 disabled:opacity-50"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Sheet Tanggal Baru
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Automatic Month Rollover Banner */}
          {monthRolloverNeeded && (
            <div className="mb-5 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm text-blue-950">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <div>
                  <span className="font-semibold">Bulan baru terdeteksi:</span> File aktif saat
                  ini adalah <strong>{activeFile?.name}</strong>, sedangkan sekarang sudah{' '}
                  <strong>{getMonthLabelFromKey(currentMonthKey)}</strong>. Buat file spreadsheet
                  baru otomatis dengan warna &amp; dropdown yang sama?
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewMonthModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-blue-800"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Buat File {getMonthLabelFromKey(currentMonthKey)}
              </button>
            </div>
          )}

          {/* Error Banner */}
          {syncError && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="font-semibold hover:underline"
              >
                Tutup
              </button>
            </div>
          )}

          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {currentMeta.heading}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{currentMeta.description}</p>
          </div>

          {(isLoadingFiles || isLoadingReport) && !report ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-52 animate-pulse rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="h-4 w-24 rounded bg-slate-200" />
                  <div className="mt-4 h-5 w-48 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-36 rounded bg-slate-100" />
                  <div className="mt-6 space-y-2">
                    <div className="h-3 w-full rounded bg-slate-100" />
                    <div className="h-3 w-5/6 rounded bg-slate-100" />
                    <div className="h-3 w-2/3 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : !report && activeTab !== 'appscript' ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <FileSpreadsheet className="mx-auto h-10 w-10 text-teal-700" />
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Hubungkan Template Asli atau Buat File Pertama
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
                Supaya seluruh <strong>warna, border, merge, dan dropdown</strong> asli dari file{' '}
                <strong>Salinan LAPORAN PASIEN BULAN DESEMBER 2026</strong> tetap 100% utuh di
                setiap bulan berikutnya, cukup tempelkan link Google Sheets-nya sekali lewat tombol{' '}
                <strong>Atur Template Master</strong>.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
                >
                  <Link2 className="h-4 w-4" />
                  Atur Template Master (Link Sheets)
                </button>
                <button
                  type="button"
                  onClick={() => setNewMonthModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <FolderPlus className="h-4 w-4" />
                  Buat File Baru
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'beranda' && report && (
                <BedBoardView
                  report={report}
                  activeShift={activeShift}
                  onShiftChange={setActiveShift}
                  onEditBed={handleOpenEdit}
                />
              )}

              {activeTab === 'operan' && report && (
                <ShiftHandoverView
                  report={report}
                  activeShift={activeShift}
                  onShiftChange={setActiveShift}
                  onUpdatePjShift={handleUpdatePjShift}
                  onQuickSaveShift={handleQuickSaveShift}
                  onEditBed={handleOpenEdit}
                  onNotify={notify}
                />
              )}

              {activeTab === 'tabel' && report && (
                <PatientTableView
                  report={report}
                  onImportReport={handleImportReport}
                  onEditBed={handleOpenEdit}
                  onNotify={notify}
                />
              )}

              {activeTab === 'statistik' && report && <StatsView report={report} />}

              {activeTab === 'appscript' && (
                <AppsScriptView
                  report={report || createBlankTemplateReport()}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <BedEditorModal
        bed={editingBed}
        initialShift={editingShift}
        dropdownOptions={dropdownOptions}
        allBeds={report?.beds || []}
        onClose={() => setEditingBed(null)}
        onSave={handleSaveBed}
        onClearBed={handleClearBed}
      />

      <TemplateSettingsModal
        open={templateModalOpen}
        token={token}
        currentTemplate={masterTemplate}
        driveFiles={files}
        onClose={() => setTemplateModalOpen(false)}
        onSaveTemplate={handleSaveTemplate}
        onOpenExistingById={(file) => {
          if (token) void openSpreadsheet(token, file);
        }}
      />

      <NewMonthModal
        open={newMonthModalOpen}
        defaultMonthKey={currentMonthKey}
        hasActiveSource={Boolean(report)}
        templateName={effectiveTemplateName}
        activePatientsCount={activePatientsCount}
        busy={isMutating}
        onClose={() => setNewMonthModalOpen(false)}
        onCreate={handleCreateMonthFile}
      />

      <NewSheetTabModal
        open={newSheetTabModalOpen}
        currentTab={activeTabMeta}
        allTabs={tabs}
        activePatientsCount={activePatientsCount}
        busy={isMutating}
        onClose={() => setNewSheetTabModalOpen(false)}
        onCreate={handleCreateNextDayTab}
      />

      <ConfirmActionModal
        request={confirmRequest}
        busy={isMutating}
        onCancel={() => setConfirmRequest(null)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
