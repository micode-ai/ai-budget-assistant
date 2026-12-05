import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useFinancialMonth } from '@/hooks/useFinancialMonth';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useReportStore } from '@/stores/reportStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useAuthStore } from '@/stores/authStore';
import { getIntlLocale } from '@/i18n';
import { DatePicker } from '@/components/DatePicker';
import { useLocalSearchParams } from 'expo-router';
import {
  buildRecentMonthAnchors,
  formatDigestPeriod,
  formatMonthLabel,
  reportSelectionFromAnalytics,
  resolveReportDateRange,
  type ReportRangeMode,
} from '@/features/reports/reportDateRange';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import type { GenerateReportDto, ReportListItem } from '@budget/shared-types';
import type { Currency } from '@budget/shared-types';
import { ReportScopePicker, type ReportScope } from '@/components/reports/ReportScopePicker';
import { useAccountGroups } from '@/features/all-accounts/useAccountGroups';
import { resolveExcludedAccounts } from '@/features/all-accounts/useAllAccounts';
import { useAccountStore } from '@/stores/accountStore';
import { ContextHint } from '@/components/shared/ContextHint';
import { useReportScopeHint } from '@/features/contextHints/useReportScopeHint';
import { categoryLabel } from '@/utils/entityLabel';
import { fontFamilies } from '@/theme/typography';

type ReportFormat = 'csv' | 'pdf' | 'excel';

/** How far back the "specific month" picker offers to go. */
const MONTH_PICKER_COUNT = 24;

export default function ReportsScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { user } = useAuthStore();
  const { getCategoryById } = useCategoryStore();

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
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useEffect(() => {
    loadReports();
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    loadMonthlyDigest(month);
  }, [loadReports, loadMonthlyDigest]);

  const intlLocale = getIntlLocale();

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

  const buildDto = (startDate: string, endDate: string): GenerateReportDto => {
    return {
      format: selectedFormat,
      startDate,
      endDate,
      includeExpenses: true,
      includeIncomes: true,
      locale: i18n.language,
    };
  };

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

  const FORMATS: { key: ReportFormat; label: string; icon: string }[] = [
    { key: 'csv', label: 'CSV', icon: 'document-text-outline' },
    { key: 'pdf', label: 'PDF', icon: 'document-outline' },
    { key: 'excel', label: 'Excel', icon: 'grid-outline' },
  ];

  const DATE_RANGES: { key: ReportRangeMode; label: string }[] = [
    { key: 'week', label: t('reports.lastWeek') },
    { key: 'month', label: t('reports.thisMonth') },
    { key: 'quarter', label: t('reports.lastQuarter') },
    { key: 'year', label: t('reports.thisYear') },
    { key: 'specificMonth', label: t('reports.specificMonth') },
    { key: 'custom', label: t('reports.customRange') },
  ];

  const currency = (digest?.digest.currencyCode || user?.currencyCode || 'USD') as Currency;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Report Generator */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('reports.generateReport')}</Text>

          {accounts.length >= 2 && (
            <ReportScopePicker
              scope={scope}
              onScope={setScope}
              groups={groups}
              groupId={groupId}
              onGroupId={setGroupId}
            />
          )}
          {accounts.length >= 2 && scopeHint && (
            <View style={{ marginTop: theme.spacing[3] }}>
              <ContextHint
                text={scopeHint.text}
                actionLabel={scopeHint.actionLabel}
                onAction={scopeHint.onAction}
                onDismiss={scopeHint.onDismiss}
              />
            </View>
          )}

          {/* Format Selector */}
          <Text style={[styles.fieldLabel, { marginTop: theme.spacing[4] }]}>
            {t('reports.format')}
          </Text>
          <View style={styles.formatRow}>
            {FORMATS.map((fmt) => (
              <TouchableOpacity
                key={fmt.key}
                style={[styles.formatCard, selectedFormat === fmt.key && styles.formatCardActive]}
                onPress={() => setSelectedFormat(fmt.key)}
              >
                <Ionicons
                  name={fmt.icon as any}
                  size={24}
                  color={
                    selectedFormat === fmt.key ? theme.colors.primary : theme.colors.textTertiary
                  }
                />
                <Text
                  style={[
                    styles.formatLabel,
                    selectedFormat === fmt.key && styles.formatLabelActive,
                  ]}
                >
                  {fmt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Date Range */}
          <Text style={[styles.fieldLabel, { marginTop: theme.spacing[4] }]}>
            {t('reports.dateRange')}
          </Text>
          <View style={styles.rangeRow}>
            {DATE_RANGES.map((range) => (
              <TouchableOpacity
                key={range.key}
                style={[styles.rangeChip, rangeMode === range.key && styles.rangeChipActive]}
                onPress={() => setRangeMode(range.key)}
              >
                <Text
                  style={[
                    styles.rangeChipText,
                    rangeMode === range.key && styles.rangeChipTextActive,
                  ]}
                >
                  {range.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* A specific month */}
          {rangeMode === 'specificMonth' && (
            <View style={styles.rangeDetail}>
              <Text style={styles.rangeDetailLabel}>{t('reports.selectMonth')}</Text>
              <ScrollView
                ref={monthScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthRow}
              >
                {monthOptions.map((anchor) => {
                  const key = `${anchor.getFullYear()}-${anchor.getMonth()}`;
                  const isSelected =
                    !!monthAnchor &&
                    monthAnchor.getFullYear() === anchor.getFullYear() &&
                    monthAnchor.getMonth() === anchor.getMonth();
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.rangeChip, isSelected && styles.rangeChipActive]}
                      onPress={() => setMonthAnchor(anchor)}
                      // A month seeded from Analytics can sit well off the right
                      // edge of the strip; chip widths vary by month name, so the
                      // offset is only knowable once it has laid out.
                      onLayout={isSelected ? (e) => revealMonth(e.nativeEvent.layout.x) : undefined}
                    >
                      <Text
                        style={[styles.rangeChipText, isSelected && styles.rangeChipTextActive]}
                      >
                        {formatMonthLabel(anchor, intlLocale)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* An arbitrary range */}
          {rangeMode === 'custom' && (
            <View style={styles.rangeDetail}>
              <View style={styles.customRow}>
                <View style={styles.customField}>
                  <Text style={styles.rangeDetailLabel}>{t('reports.from')}</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowStartPicker(true)}
                  >
                    <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                    <Text style={styles.dateButtonText}>
                      {customStart
                        ? formatDate(customStart, undefined, intlLocale)
                        : t('reports.pickDate')}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.customField}>
                  <Text style={styles.rangeDetailLabel}>{t('reports.to')}</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setShowEndPicker(true)}
                  >
                    <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                    <Text style={styles.dateButtonText}>
                      {customEnd
                        ? formatDate(customEnd, undefined, intlLocale)
                        : t('reports.pickDate')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {showStartPicker && (
                <DatePicker
                  value={customStart ?? new Date()}
                  onChange={(selectedDate) => {
                    setShowStartPicker(Platform.OS === 'ios');
                    if (selectedDate) setCustomStart(selectedDate);
                  }}
                />
              )}
              {showEndPicker && (
                <DatePicker
                  value={customEnd ?? customStart ?? new Date()}
                  onChange={(selectedDate) => {
                    setShowEndPicker(Platform.OS === 'ios');
                    if (selectedDate) setCustomEnd(selectedDate);
                  }}
                />
              )}
            </View>
          )}

          {/* What will actually be exported — the selected preset's own dates,
              so a label can never quietly disagree with the report's header. */}
          <Text style={[styles.rangePreview, !resolvedRange && styles.rangePreviewInvalid]}>
            {resolvedRange
              ? `${resolvedRange.startDate} — ${resolvedRange.endDate}`
              : rangeMode === 'custom'
                ? t('reports.rangeIncomplete')
                : t('reports.selectMonthHint')}
          </Text>

          {/* Generate Button */}
          <TouchableOpacity
            style={[
              styles.generateButton,
              (isGenerating || !resolvedRange || groupMissing) && styles.generateButtonDisabled,
            ]}
            onPress={handleGenerate}
            disabled={isGenerating || !resolvedRange || groupMissing}
          >
            {isGenerating ? (
              <ActivityIndicator size="small" color={theme.colors.textInverse} />
            ) : (
              <Ionicons name="download-outline" size={20} color={theme.colors.textInverse} />
            )}
            <Text style={styles.generateButtonText}>
              {isGenerating ? t('reports.generating') : t('reports.generate')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Monthly Digest */}
        {digest && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('reports.monthlyDigest')}</Text>
            <View style={styles.digestCard}>
              <Text style={styles.digestPeriod}>
                {formatDigestPeriod(digest.digest.periodLabel, intlLocale)}
              </Text>
              {/* Sits right under Generate, so it reads as that button's result
                  unless it says otherwise. It is always the current month. */}
              <Text style={styles.digestNote}>{t('reports.monthlyDigestIndependent')}</Text>
              <View style={styles.digestMetrics}>
                <View style={styles.digestMetric}>
                  <Text style={styles.digestMetricLabel}>{t('reports.income')}</Text>
                  <Text style={[styles.digestMetricValue, { color: theme.colors.success }]}>
                    {formatCurrency(digest.digest.totalIncome, currency)}
                  </Text>
                </View>
                <View style={styles.digestMetric}>
                  <Text style={styles.digestMetricLabel}>{t('reports.expenses')}</Text>
                  <Text style={[styles.digestMetricValue, { color: theme.colors.danger }]}>
                    {formatCurrency(digest.digest.totalExpenses, currency)}
                  </Text>
                </View>
              </View>
              <View style={styles.digestSavings}>
                <Text style={styles.digestSavingsLabel}>{t('reports.savingsRate')}</Text>
                <Text
                  style={[
                    styles.digestSavingsValue,
                    {
                      color:
                        digest.digest.savingsRate >= 0 ? theme.colors.success : theme.colors.danger,
                    },
                  ]}
                >
                  {digest.digest.savingsRate.toFixed(1)}%
                </Text>
              </View>
              {digest.digest.topCategories.length > 0 && (
                <View style={styles.digestCategories}>
                  <Text style={styles.digestCategoriesTitle}>{t('reports.topCategories')}</Text>
                  {digest.digest.topCategories.slice(0, 3).map((cat, i) => {
                    const localCat = cat.categoryId ? getCategoryById(cat.categoryId) : null;
                    const displayName = localCat
                      ? categoryLabel(localCat)
                      : cat.name || t('common.uncategorized');
                    return (
                      <View key={i} style={styles.digestCategoryRow}>
                        <Text style={styles.digestCategoryName}>{displayName}</Text>
                        <Text style={styles.digestCategoryAmount}>
                          {formatCurrency(cat.amount, currency)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Recent Reports */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('reports.recentReports')}</Text>
          {isLoading ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : reports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="document-outline" size={40} color={theme.colors.textDisabled} />
              <Text style={styles.emptyText}>{t('reports.noReports')}</Text>
            </View>
          ) : (
            reports.map((report) => (
              <View key={report.id} style={styles.reportItem}>
                <View style={styles.reportIcon}>
                  <Ionicons
                    name={
                      report.format === 'pdf'
                        ? 'document-outline'
                        : report.format === 'excel'
                          ? 'grid-outline'
                          : 'document-text-outline'
                    }
                    size={20}
                    color={theme.colors.primary}
                  />
                </View>
                <View style={styles.reportInfo}>
                  <Text style={styles.reportName} numberOfLines={1}>
                    {report.fileName}
                  </Text>
                  <Text style={styles.reportMeta}>
                    {report.format.toUpperCase()} ·{' '}
                    {new Date(report.createdAt).toLocaleDateString()}
                    {report.fileSize ? ` · ${(report.fileSize / 1024).toFixed(0)} KB` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => handleDownload(report)}
                  style={styles.reportAction}
                >
                  <Ionicons name="download-outline" size={20} color={theme.colors.textTertiary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleShare(report)} style={styles.reportAction}>
                  <Ionicons name="share-outline" size={20} color={theme.colors.textTertiary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(report)} style={styles.reportAction}>
                  <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {error && (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={18} color={theme.colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  section: {
    marginBottom: theme.spacing[6],
  },
  sectionTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  fieldLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
    textTransform: 'uppercase' as const,
  },

  // Format selector
  formatRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
  },
  formatCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    borderWidth: 2,
    borderColor: theme.colors.border,
  },
  formatCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  formatLabel: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
  },
  formatLabelActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  tierBadge: {
    position: 'absolute' as const,
    top: theme.spacing[1],
    right: theme.spacing[1],
    backgroundColor: theme.colors.warning,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[1],
    paddingVertical: 1,
  },
  tierBadgeText: {
    fontSize: 9,
    fontFamily: fontFamilies.bold,
    color: theme.colors.onSemantic,
  },

  // Date range
  rangeRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  rangeChip: {
    paddingVertical: theme.spacing[2.5],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rangeChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  rangeChipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  rangeChipTextActive: {
    color: theme.colors.textInverse,
  },

  // Specific month / custom range detail
  rangeDetail: {
    marginTop: theme.spacing[3],
  },
  rangeDetailLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
  },
  monthRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
    paddingRight: theme.spacing[2],
  },
  customRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
  },
  customField: {
    flex: 1,
  },
  dateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  dateButtonText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  rangePreview: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[3],
  },
  rangePreviewInvalid: {
    color: theme.colors.warning,
  },

  // Generate button
  generateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginTop: theme.spacing[5],
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  generateButtonText: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textInverse,
  },

  // Digest card
  digestCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    ...theme.shadows.sm,
  },
  digestPeriod: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  digestNote: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    marginTop: theme.spacing[1],
    marginBottom: theme.spacing[4],
  },
  digestMetrics: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  digestMetric: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    alignItems: 'center' as const,
  },
  digestMetricLabel: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    marginBottom: theme.spacing[1],
  },
  digestMetricValue: {
    ...theme.textStyles.h3,
    fontFamily: fontFamilies.bold,
  },
  digestSavings: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  digestSavingsLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  digestSavingsValue: {
    ...theme.textStyles.h3,
    fontFamily: fontFamilies.bold,
  },
  digestCategories: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    paddingTop: theme.spacing[3],
  },
  digestCategoriesTitle: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
  },
  digestCategoryRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[1.5],
  },
  digestCategoryName: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
  digestCategoryAmount: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },

  // Recent reports
  reportItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3.5],
    marginBottom: theme.spacing[2],
    gap: theme.spacing[3],
  },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  reportInfo: {
    flex: 1,
  },
  reportAction: {
    padding: theme.spacing[1],
  },
  reportName: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  reportMeta: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[0.5],
  },

  // Empty / Error
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[8],
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  emptyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textTertiary,
  },
  errorCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.dangerLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  errorText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
    flex: 1,
  },
});
