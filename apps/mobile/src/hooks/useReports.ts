import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams } from 'expo-router';
import type { Currency, GenerateReportDto, ReportListItem } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { useReportStore } from '@/stores/reportStore';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useFinancialMonth } from '@/hooks/useFinancialMonth';
import {
  buildRecentMonthAnchors,
  reportSelectionFromAnalytics,
  resolveReportDateRange,
  type ReportRangeMode,
} from '@/features/reports/reportDateRange';
import type { ReportScope } from '@/components/reports/ReportScopePicker';
import { useAccountGroups } from '@/features/all-accounts/useAccountGroups';
import { resolveExcludedAccounts } from '@/features/all-accounts/useAllAccounts';
import { useReportScopeHint } from '@/features/contextHints/useReportScopeHint';

export type ReportFormat = 'csv' | 'pdf' | 'excel';

/** How far back the "specific month" picker offers to go. */
const MONTH_PICKER_COUNT = 24;

/**
 * Data, filter state and actions of the reports screen. The route and the
 * `components/reports/*` sections only render what this returns, so a desktop
 * layout can reuse the same view with the same state.
 */
export function useReports() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const {
    reports,
    isGenerating,
    isLoading,
    error,
    digest,
    generateReport,
    generateConsolidatedReport,
    loadReports,
    deleteReport,
    shareReport,
    downloadReport,
    loadMonthlyDigest,
  } = useReportStore();

  // Opened from the Analytics tab's "Export report", which passes the period the
  // user was actually looking at. Seeded once: the screen is pushed over the
  // tabs, so going back pops it and re-entry remounts with the fresh params.
  const params = useLocalSearchParams<{ range?: string; month?: string; year?: string }>();
  // The month presets follow the account's financial month (ABA-783).
  const { anchorDay } = useFinancialMonth();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- launch params, read once on mount
  const seed = useMemo(() => reportSelectionFromAnalytics(params, new Date(), anchorDay), []);

  const [selectedFormat, setSelectedFormat] = useState<ReportFormat>('csv');
  const [rangeMode, setRangeMode] = useState<ReportRangeMode>(seed?.mode ?? 'month');
  const [monthAnchor, setMonthAnchor] = useState<Date | null>(seed?.monthAnchor ?? null);
  const [customStart, setCustomStart] = useState<Date | null>(seed?.customStart ?? null);
  const [customEnd, setCustomEnd] = useState<Date | null>(seed?.customEnd ?? null);
  const [scope, setScope] = useState<ReportScope>('thisAccount');
  const [groupId, setGroupId] = useState<string | null>(null);
  // Groups are Pro and only matter for the group scope: do not hit the paywalled route on every mount.
  const { groups } = useAccountGroups(scope === 'group');
  // A group deleted elsewhere (or gone after a reload) must not stay selected.
  useEffect(() => {
    if (groupId && !groups.some((g) => g.id === groupId)) setGroupId(null);
  }, [groups, groupId]);
  const accounts = useAccountStore((s) => s.accounts);
  // H12 (slot `reportScope`, the screen's only slot): "this account" while the user has two or
  // more counted accounts. The action only switches the scope below; nothing is generated.
  const scopeHint = useReportScopeHint(scope, setScope);
  // A cross-account report spans accounts with different anchors: use calendar months there.
  const rangeAnchorDay = scope === 'thisAccount' ? anchorDay : null;

  useEffect(() => {
    loadReports();
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    loadMonthlyDigest(month);
  }, [loadReports, loadMonthlyDigest]);

  const monthOptions = useMemo(() => {
    const anchors = buildRecentMonthAnchors(MONTH_PICKER_COUNT, new Date(), rangeAnchorDay);
    const seeded = seed?.monthAnchor;
    // Analytics can page back further than the picker offers; keep that month
    // reachable instead of showing the strip with nothing selected.
    if (
      seeded &&
      !anchors.some(
        (a) => a.getFullYear() === seeded.getFullYear() && a.getMonth() === seeded.getMonth()
      )
    ) {
      anchors.push(seeded);
    }
    return anchors;
  }, [seed, rangeAnchorDay]);

  const monthScrollRef = useRef<ScrollView>(null);
  const monthRevealed = useRef(false);

  // Scrolls the selected month into view exactly once, on the first layout that
  // reports its position. Later scrolling is the user's.
  const revealMonth = useCallback((x: number) => {
    if (monthRevealed.current || x <= 0) return;
    monthRevealed.current = true;
    monthScrollRef.current?.scrollTo({ x: Math.max(0, x - 16), animated: false });
  }, []);

  // `null` while a custom range is half-picked or backwards — Generate stays
  // disabled rather than sending a range the report cannot honour.
  const resolvedRange = useMemo(
    () =>
      resolveReportDateRange(
        { mode: rangeMode, monthAnchor, customStart, customEnd },
        new Date(),
        rangeAnchorDay
      ),
    [rangeMode, monthAnchor, customStart, customEnd, rangeAnchorDay]
  );

  const groupMissing = scope === 'group' && !groupId;

  const buildDto = (startDate: string, endDate: string): GenerateReportDto => ({
    format: selectedFormat,
    startDate,
    endDate,
    includeExpenses: true,
    includeIncomes: true,
    locale: i18n.language,
  });

  const finishGenerate = async (reportId: string | null) => {
    if (!reportId) return;

    const newReport = useReportStore.getState().reports.find((r) => r.id === reportId);
    if (!newReport) return;

    // Save it, don't just offer to forward it: on Android this opens the folder
    // picker and writes the file, which is what "export" means. iOS has no such
    // picker so it stays the share sheet, and web downloads. Sharing is still one
    // tap away from the report's row below.
    const result = await downloadReport(newReport.id, newReport.fileName);
    if (result.status === 'saved') {
      showAlert(t('common.success'), t('reports.reportSavedTo', { location: result.location }));
    } else if (result.status === 'shared') {
      showAlert(t('common.success'), t('reports.reportGenerated'));
    }
    // 'cancelled' is the user backing out of the picker — say nothing. 'error'
    // has already been put on the store and is rendered above the form.
  };

  const handleGenerate = async () => {
    if (!resolvedRange) return;
    const { startDate, endDate } = resolvedRange;
    if (groupMissing) return;
    const reportId =
      scope === 'thisAccount'
        ? await generateReport(buildDto(startDate, endDate))
        : await generateConsolidatedReport({
            format: selectedFormat,
            startDate,
            endDate,
            includeExpenses: true,
            includeIncomes: true,
            locale: i18n.language,
            ...(scope === 'group' && groupId
              ? { groupId }
              : { exclude: resolveExcludedAccounts(user?.id, accounts) }),
          });
    await finishGenerate(reportId);
  };

  const handleShare = async (report: ReportListItem) => {
    await shareReport(report.id, report.fileName);
  };

  const handleDownload = async (report: ReportListItem) => {
    await downloadReport(report.id, report.fileName);
  };

  const handleDelete = (report: ReportListItem) => {
    showAlert(t('reports.deleteTitle'), t('reports.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => deleteReport(report.id),
      },
    ]);
  };

  const currency = (digest?.digest.currencyCode || user?.currencyCode || 'USD') as Currency;

  return {
    // data
    reports,
    isGenerating,
    isLoading,
    error,
    digest,
    currency,
    // generator state
    selectedFormat,
    setSelectedFormat,
    rangeMode,
    setRangeMode,
    monthAnchor,
    setMonthAnchor,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    scope,
    setScope,
    groupId,
    setGroupId,
    groups,
    showScopePicker: accounts.length >= 2,
    scopeHint,
    monthOptions,
    monthScrollRef,
    revealMonth,
    resolvedRange,
    groupMissing,
    // actions
    handleGenerate,
    handleShare,
    handleDownload,
    handleDelete,
  };
}

export type ReportsState = ReturnType<typeof useReports>;
