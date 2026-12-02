import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import type { AdhocSeries, AdhocChartSpec } from '@budget/shared-types';
import { InteractiveDonutChart } from '@/components/interactive-charts/InteractiveDonutChart';
import { InteractiveBarChart } from '@/components/interactive-charts/InteractiveBarChart';
import { InteractiveLineChart } from '@/components/interactive-charts/InteractiveLineChart';
import { chartsApi } from '@/services/charts.api';
import { shareFile } from '@/services/fileExport';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { createSharedResultStyles } from './sharedResultStyles';
import {
  chartNotes,
  chartPoints,
  formatChartAmount,
  isClarification,
  shareChart,
  type ChartRefusalCode,
} from './chartResultModel';
import { fontFamilies } from '@/theme/typography';

/**
 * A refused or failed `draw_chart`: tier_required offers the upgrade sheet, every other code one
 * localized line (`chart_failed` is the generic fallback, never the raw error text).
 */
export function ChartRefusalCard({ code }: { code: ChartRefusalCode }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createSharedResultStyles);

  if (code === 'tier_required') {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="lock-closed-outline" size={18} color={theme.colors.primary} />
          <Text style={styles.headerText}>{t('chat.chartResult.refusal.tier_required')}</Text>
        </View>
        <TouchableOpacity
          style={local.shareRow}
          onPress={() => useUpgradeStore.getState().show()}
          activeOpacity={0.7}
        >
          <Ionicons name="rocket-outline" size={18} color={theme.colors.primary} />
          <Text style={[local.shareText, { color: theme.colors.primary }]}>
            {t('chat.chartResult.upgrade')}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={[local.note, { color: theme.colors.textSecondary }]}>
        {t(`chat.chartResult.refusal.${code}`)}
      </Text>
    </View>
  );
}

export function ChartResult({
  data,
  desktop,
}: {
  data: Record<string, unknown>;
  desktop: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createSharedResultStyles);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);

  const series = data.series as AdhocSeries | undefined;
  const spec = (data.attachment as { spec?: AdhocChartSpec } | undefined)?.spec;

  const onShare = useCallback(async () => {
    if (!spec || sharing) return;
    setSharing(true);
    setShareError(false);
    const outcome = await shareChart(spec, { adhocImage: chartsApi.adhocImage, shareFile });
    if (outcome === 'upgrade') useUpgradeStore.getState().show();
    else if (outcome === 'failed') setShareError(true);
    setSharing(false);
  }, [spec, sharing]);

  if (isClarification(data) || !series) return null;

  const points = chartPoints(series);
  const format = (v: number) => formatChartAmount(v, series.currency);
  const notes = chartNotes(series);
  const sideLegend = desktop && series.appliedForm === 'pie';

  const chart =
    series.appliedForm === 'pie' ? (
      <InteractiveDonutChart
        data={points}
        size={desktop ? 240 : undefined}
        formatValue={format}
        showLegend={!sideLegend}
      />
    ) : series.appliedForm === 'line' ? (
      <InteractiveLineChart data={points} formatValue={format} />
    ) : (
      <InteractiveBarChart data={points} formatValue={format} />
    );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="pie-chart-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.headerText} numberOfLines={2}>
          {series.title}
        </Text>
      </View>
      {series.subjectLabel ? (
        <Text style={[local.subject, { color: theme.colors.textSecondary }]}>{series.subjectLabel}</Text>
      ) : null}
      <Text style={[styles.listItemAmount, desktop && styles.listItemAmountDesktop]}>
        {format(series.total)}
      </Text>
      {sideLegend ? (
        <View style={local.desktopRow}>
          {chart}
          <View style={local.legend}>
            {series.rows.map((r, i) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.listItemText} numberOfLines={1}>
                  {r.label}
                </Text>
                <Text style={styles.listItemAmount}>
                  {format(r.amount)} ({Number(r.pct || 0).toFixed(0)}%)
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        chart
      )}
      {notes.approx && (
        <Text style={[local.note, { color: theme.colors.textSecondary }]}>{t('chat.chartResult.approx')}</Text>
      )}
      {notes.truncated != null && (
        <Text style={[local.note, { color: theme.colors.textSecondary }]}>
          {t('chat.chartResult.truncated', { count: notes.truncated })}
        </Text>
      )}
      {notes.noMerchant != null && (
        <Text style={[local.note, { color: theme.colors.textSecondary }]}>
          {t('chat.chartResult.noMerchant', { amount: format(notes.noMerchant) })}
        </Text>
      )}
      {notes.refundsNotNetted && (
        <Text style={[local.note, { color: theme.colors.textSecondary }]}>
          {t('chat.chartResult.refundsNotNetted')}
        </Text>
      )}
      {notes.matched != null && (
        <Text style={[local.note, { color: theme.colors.textSecondary }]}>
          {t('chat.chartResult.matched', { count: notes.matched })}
        </Text>
      )}
      {spec && (
        <TouchableOpacity style={local.shareRow} onPress={onShare} disabled={sharing} activeOpacity={0.7}>
          {sharing ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <Ionicons name="share-outline" size={18} color={theme.colors.primary} />
          )}
          <Text style={[local.shareText, { color: theme.colors.primary }]}>{t('chat.chartResult.share')}</Text>
        </TouchableOpacity>
      )}
      {shareError && (
        <Text style={[local.note, { color: theme.colors.danger }]}>{t('chat.chartResult.shareFailed')}</Text>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  subject: { fontFamily: fontFamilies.regular, fontSize: 13, marginTop: 2, marginBottom: 4 },
  note: { fontFamily: fontFamilies.regular, fontSize: 12, marginTop: 6 },
  desktopRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  legend: { flex: 1 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingVertical: 6 },
  shareText: { fontSize: 14, fontFamily: fontFamilies.semiBold },
});
