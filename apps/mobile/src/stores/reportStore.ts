import { create } from 'zustand';
import { endListLoad, startListLoad } from '@/features/loading/listLoads';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { useBackupStatusStore } from '@/stores/backupStatusStore';
import { saveFile, shareFile, type FileExportResult } from '@/services/fileExport';
import type {
  GenerateReportDto,
  ConsolidatedReportRequest,
  ReportListItem,
  MonthlyDigestResponse,
  BackupHistoryItem,
  UpdateReportPreferencesDto,
  ReportPreferencesResponse,
} from '@budget/shared-types';

export type BackupExportResult =
  | { status: 'saved'; location: string }
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'error'; error: string };

/** `code` is the API's refusal (`EXPORT_RATE_LIMITED`, `EXPORT_BUSY`), for a translated message. */
export type DataExportResult = FileExportResult | { status: 'error'; error: string; code?: string };

interface ReportState {
  reports: ReportListItem[];
  isGenerating: boolean;
  isLoading: boolean;
  error: string | null;

  // Monthly digest
  digest: MonthlyDigestResponse | null;
  isLoadingDigest: boolean;

  // Backup
  isExporting: boolean;
  isRestoring: boolean;
  backupHistory: BackupHistoryItem[];
  /** The all-accounts export is running. */
  isExportingAll: boolean;

  // Preferences
  preferences: ReportPreferencesResponse | null;

  // Actions
  generateReport: (dto: GenerateReportDto) => Promise<string | null>;
  /** One report across all (or a group's) accounts; returns the report id, or null on failure. */
  generateConsolidatedReport: (req: ConsolidatedReportRequest) => Promise<string | null>;
  loadReports: () => Promise<void>;
  deleteReport: (reportId: string) => Promise<void>;
  shareReport: (reportId: string, fileName: string) => Promise<FileExportResult>;
  downloadReport: (reportId: string, fileName: string) => Promise<FileExportResult>;
  loadMonthlyDigest: (month: string) => Promise<void>;
  exportBackup: () => Promise<BackupExportResult>;
  exportAllData: (includeReceipts: boolean) => Promise<DataExportResult>;
  restoreBackup: (data: string, overwrite: boolean) => Promise<{ restoredCounts: Record<string, number>; errors: string[] }>;
  loadBackupHistory: () => Promise<void>;
  loadPreferences: () => Promise<void>;
  updatePreferences: (dto: UpdateReportPreferencesDto) => Promise<void>;
  reset: () => void;
}

/** Discards the record of an unsaved export, then refreshes the freshness status. */
async function settleBackupRecord(unsavedId: string | null, exportedAccountId: string | null): Promise<void> {
  try {
    if (unsavedId) await api.discardBackupRecord(unsavedId, exportedAccountId);
  } catch (err) {
    console.warn('Failed to discard backup record', err);
  }
  const accountId = useAccountStore.getState().currentAccountId;
  if (accountId) await useBackupStatusStore.getState().load(accountId);
}

export const useReportStore = create<ReportState>()((set, get) => ({
  reports: [],
  isGenerating: false,
  isLoading: false,
  error: null,
  digest: null,
  isLoadingDigest: false,
  isExporting: false,
  isRestoring: false,
  backupHistory: [],
  isExportingAll: false,
  preferences: null,

  generateReport: async (dto: GenerateReportDto) => {
    set({ isGenerating: true, error: null });
    try {
      const response = await api.generateReport(dto);
      // Reload reports list
      await get().loadReports();
      set({ isGenerating: false });
      return response.reportId;
    } catch (err) {
      set({
        isGenerating: false,
        error: err instanceof Error ? err.message : 'Failed to generate report',
      });
      return null;
    }
  },

  generateConsolidatedReport: async (req: ConsolidatedReportRequest) => {
    set({ isGenerating: true, error: null });
    try {
      const response = await api.generateConsolidatedReport(req);
      await get().loadReports();
      set({ isGenerating: false });
      return response.reportId;
    } catch (err) {
      set({
        isGenerating: false,
        error: err instanceof Error ? err.message : 'Failed to generate report',
      });
      return null;
    }
  },

  loadReports: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    startListLoad('reports', accountId);
    set({ isLoading: true, error: null });
    try {
      const response = await api.listReports();
      set({ reports: response.reports, isLoading: false });
      endListLoad('reports', accountId, true);
    } catch (err) {
      // The list itself says so, with a retry; `error` is for the actions.
      console.warn('[reportStore] loadReports failed', err);
      set({ isLoading: false });
      endListLoad('reports', accountId, false);
    }
  },

  deleteReport: async (reportId: string) => {
    try {
      await api.deleteReport(reportId);
      set(state => ({ reports: state.reports.filter(r => r.id !== reportId) }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete report' });
    }
  },

  shareReport: async (reportId: string, fileName: string) => {
    try {
      const blob = await api.downloadReport(reportId);
      const result = await shareFile(blob, fileName);
      if (result.status === 'error') set({ error: result.error });
      return result;
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Failed to share report';
      set({ error });
      return { status: 'error' as const, error };
    }
  },

  downloadReport: async (reportId: string, fileName: string) => {
    try {
      const blob = await api.downloadReport(reportId);
      const result = await saveFile(blob, fileName);
      if (result.status === 'error') set({ error: result.error });
      return result;
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Failed to download report';
      set({ error });
      return { status: 'error' as const, error };
    }
  },

  loadMonthlyDigest: async (month: string) => {
    set({ isLoadingDigest: true, error: null });
    try {
      const response = await api.getMonthlyDigest(month);
      set({ digest: response, isLoadingDigest: false });
    } catch (err) {
      set({
        isLoadingDigest: false,
        error: err instanceof Error ? err.message : 'Failed to load digest',
      });
    }
  },

  exportBackup: async (): Promise<BackupExportResult> => {
    set({ isExporting: true, error: null });
    // The server records the export when it sends it; a file that never landed must not count.
    let unsavedId: string | null = null;
    const exportedAccountId = useAccountStore.getState().currentAccountId;
    try {
      const { blob, fileName, backupId } = await api.downloadBackupData();
      unsavedId = backupId;

      // Android: folder picker; iOS: share sheet; web: browser download.
      // A cancelled picker comes back as 'cancelled' and the caller stays quiet.
      const result = await saveFile(blob, fileName);
      if (result.status === 'saved' || result.status === 'shared') unsavedId = null;
      await settleBackupRecord(unsavedId, exportedAccountId);

      await get().loadBackupHistory();
      set({ isExporting: false, error: result.status === 'error' ? result.error : null });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to export backup';
      await settleBackupRecord(unsavedId, exportedAccountId);
      set({ isExporting: false, error: message });
      return { status: 'error', error: message };
    }
  },

  exportAllData: async (includeReceipts: boolean): Promise<DataExportResult> => {
    set({ isExportingAll: true });
    try {
      const { blob, fileName } = await api.exportAllData(includeReceipts);
      return await saveFile(blob, fileName);
    } catch (err) {
      return {
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to export data',
        code: (err as { code?: string }).code,
      };
    } finally {
      set({ isExportingAll: false });
    }
  },

  restoreBackup: async (data: string, overwrite: boolean) => {
    set({ isRestoring: true, error: null });
    try {
      const response = await api.restoreBackup(data, overwrite);
      set({ isRestoring: false });
      return { restoredCounts: response.restoredCounts, errors: response.errors };
    } catch (err) {
      set({
        isRestoring: false,
        error: err instanceof Error ? err.message : 'Failed to restore backup',
      });
      return { restoredCounts: {}, errors: [err instanceof Error ? err.message : 'Unknown error'] };
    }
  },

  loadBackupHistory: async () => {
    try {
      const history = await api.getBackupHistory();
      set({ backupHistory: history });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load backup history' });
    }
  },

  loadPreferences: async () => {
    try {
      const prefs = await api.getReportPreferences();
      set({ preferences: prefs });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load preferences' });
    }
  },

  updatePreferences: async (dto: UpdateReportPreferencesDto) => {
    try {
      const prefs = await api.updateReportPreferences(dto);
      set({ preferences: prefs });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update preferences' });
    }
  },

  reset: () => {
    set({
      reports: [],
      isGenerating: false,
      isLoading: false,
      error: null,
      digest: null,
      isLoadingDigest: false,
      isExporting: false,
      isRestoring: false,
      backupHistory: [],
      isExportingAll: false,
      preferences: null,
    });
  },
}));
