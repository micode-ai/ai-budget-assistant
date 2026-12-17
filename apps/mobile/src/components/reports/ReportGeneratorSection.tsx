import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { DatePicker } from '@/components/DatePicker';
import { ContextHint } from '@/components/shared/ContextHint';
import { ReportScopePicker } from '@/components/reports/ReportScopePicker';
import { formatMonthLabel, type ReportRangeMode } from '@/features/reports/reportDateRange';
import { formatDate } from '@budget/shared-utils';
import type { ReportFormat, ReportsState } from '@/hooks/useReports';

type Props = Pick<
  ReportsState,
  | 'selectedFormat'
  | 'setSelectedFormat'
  | 'rangeMode'
  | 'setRangeMode'
  | 'monthAnchor'
  | 'setMonthAnchor'
  | 'customStart'
  | 'setCustomStart'
  | 'customEnd'
  | 'setCustomEnd'
  | 'scope'
  | 'setScope'
  | 'groupId'
  | 'setGroupId'
  | 'groups'
  | 'showScopePicker'
  | 'scopeHint'
  | 'monthOptions'
  | 'monthScrollRef'
  | 'revealMonth'
  | 'resolvedRange'
  | 'groupMissing'
  | 'isGenerating'
  | 'handleGenerate'
>;

const FORMATS: { key: ReportFormat; label: string; icon: string }[] = [
  { key: 'csv', label: 'CSV', icon: 'document-text-outline' },
  { key: 'pdf', label: 'PDF', icon: 'document-outline' },
  { key: 'excel', label: 'Excel', icon: 'grid-outline' },
];

export function ReportGeneratorSection(p: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const intlLocale = getIntlLocale();
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const DATE_RANGES: { key: ReportRangeMode; label: string }[] = [
    { key: 'week', label: t('reports.lastWeek') },
    { key: 'month', label: t('reports.thisMonth') },
    { key: 'quarter', label: t('reports.lastQuarter') },
    { key: 'year', label: t('reports.thisYear') },
    { key: 'specificMonth', label: t('reports.specificMonth') },
    { key: 'custom', label: t('reports.customRange') },
  ];

  const { rangeMode, selectedFormat, resolvedRange } = p;
  const generateDisabled = p.isGenerating || !resolvedRange || p.groupMissing;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('reports.generateReport')}</Text>

      {p.showScopePicker && (
        <ReportScopePicker
          scope={p.scope}
          onScope={p.setScope}
          groups={p.groups}
          groupId={p.groupId}
          onGroupId={p.setGroupId}
        />
      )}
      {p.showScopePicker && p.scopeHint && (
        <View style={{ marginTop: theme.spacing[3] }}>
          <ContextHint
            text={p.scopeHint.text}
            actionLabel={p.scopeHint.actionLabel}
            onAction={p.scopeHint.onAction}
            onDismiss={p.scopeHint.onDismiss}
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
            onPress={() => p.setSelectedFormat(fmt.key)}
          >
            <Ionicons
              name={fmt.icon as any}
              size={24}
              color={selectedFormat === fmt.key ? theme.colors.primary : theme.colors.textTertiary}
            />
            <Text
              style={[styles.formatLabel, selectedFormat === fmt.key && styles.formatLabelActive]}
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
            onPress={() => p.setRangeMode(range.key)}
          >
            <Text
              style={[styles.rangeChipText, rangeMode === range.key && styles.rangeChipTextActive]}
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
            ref={p.monthScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.monthRow}
          >
            {p.monthOptions.map((anchor) => {
              const key = `${anchor.getFullYear()}-${anchor.getMonth()}`;
              const isSelected =
                !!p.monthAnchor &&
                p.monthAnchor.getFullYear() === anchor.getFullYear() &&
                p.monthAnchor.getMonth() === anchor.getMonth();
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.rangeChip, isSelected && styles.rangeChipActive]}
                  onPress={() => p.setMonthAnchor(anchor)}
                  // A month seeded from Analytics can sit well off the right
                  // edge of the strip; chip widths vary by month name, so the
                  // offset is only knowable once it has laid out.
                  onLayout={isSelected ? (e) => p.revealMonth(e.nativeEvent.layout.x) : undefined}
                >
                  <Text style={[styles.rangeChipText, isSelected && styles.rangeChipTextActive]}>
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
              <TouchableOpacity style={styles.dateButton} onPress={() => setShowStartPicker(true)}>
                <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                <Text style={styles.dateButtonText}>
                  {p.customStart
                    ? formatDate(p.customStart, undefined, intlLocale)
                    : t('reports.pickDate')}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.customField}>
              <Text style={styles.rangeDetailLabel}>{t('reports.to')}</Text>
              <TouchableOpacity style={styles.dateButton} onPress={() => setShowEndPicker(true)}>
                <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                <Text style={styles.dateButtonText}>
                  {p.customEnd
                    ? formatDate(p.customEnd, undefined, intlLocale)
                    : t('reports.pickDate')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {showStartPicker && (
            <DatePicker
              value={p.customStart ?? new Date()}
              onChange={(selectedDate) => {
                setShowStartPicker(Platform.OS === 'ios');
                if (selectedDate) p.setCustomStart(selectedDate);
              }}
            />
          )}
          {showEndPicker && (
            <DatePicker
              value={p.customEnd ?? p.customStart ?? new Date()}
              onChange={(selectedDate) => {
                setShowEndPicker(Platform.OS === 'ios');
                if (selectedDate) p.setCustomEnd(selectedDate);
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
        style={[styles.generateButton, generateDisabled && styles.generateButtonDisabled]}
        onPress={p.handleGenerate}
        disabled={generateDisabled}
      >
        {p.isGenerating ? (
          <ActivityIndicator size="small" color={theme.colors.textInverse} />
        ) : (
          <Ionicons name="download-outline" size={20} color={theme.colors.textInverse} />
        )}
        <Text style={styles.generateButtonText}>
          {p.isGenerating ? t('reports.generating') : t('reports.generate')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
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
});
