import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { buildMonthHeatmap, type MonthCell } from '@/features/analytics/monthHeatmap';
import type { DailySpending } from '@/features/analytics/useAnalytics';

interface Props {
  dailySpending: DailySpending[];
  startDate: Date;
  endDate: Date;
  currency: string;
  /** `YYYY-MM-DD` of the tapped day. */
  onDayPress: (dayKey: string) => void;
  desktop?: boolean;
}

const GAP = 4;
const LEVEL_OPACITY = [0, 0.25, 0.45, 0.7, 1];

/**
 * Month calendar heatmap: each day of the selected period shaded against the
 * median spending day; tap a day to open its transactions. On desktop web the
 * hovered day's total shows in the caption line. Monday-first.
 */
export function MonthCalendarCard({ dailySpending, startDate, endDate, currency, onDayPress, desktop }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const [hovered, setHovered] = useState<MonthCell | null>(null);

  const heatmap = useMemo(
    () => buildMonthHeatmap(dailySpending.map((d) => ({ date: d.date, amount: d.amount })), startDate, endDate, new Date()),
    [dailySpending, startDate, endDate],
  );
  if (heatmap.activeDays === 0) return null;

  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
  const dateOf = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const labelFor = (c: MonthCell) =>
    t('analytics.calendarDay', { date: dayFormat.format(dateOf(c.key)), amount: formatCurrency(c.amount, currency) });
  const shown = hovered ?? heatmap.peak;
  const caption = shown
    ? hovered
      ? labelFor(shown)
      : t('analytics.calendarPeak', { date: dayFormat.format(dateOf(shown.key)), amount: formatCurrency(shown.amount, currency) })
    : '';
  // 2024-01-01 was a Monday
  const headers = Array.from({ length: 7 }, (_, i) => weekdayFormat.format(new Date(2024, 0, 1 + i)));

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('analytics.monthCalTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.subtitle}>
          {t('analytics.monthCalSummary', { active: heatmap.activeDays, quiet: heatmap.noSpendDays })}
        </Text>
        <View style={[styles.grid, desktop && styles.gridDesktop]}>
          <View style={styles.row}>
            {headers.map((h, i) => (
              <Text key={i} style={styles.header}>
                {h}
              </Text>
            ))}
          </View>
          {heatmap.weeks.map((week, w) => (
            <View key={w} style={styles.row}>
              {week.map((c, i) =>
                c === null ? (
                  <View key={i} style={styles.slot} />
                ) : (
                  <Pressable
                    key={i}
                    style={[styles.slot, styles.cell, c.future ? styles.cellFuture : c.level === 0 ? styles.cellEmpty : styles.cellEmpty]}
                    disabled={c.future}
                    onPress={() => onDayPress(c.key)}
                    onHoverIn={() => setHovered(c)}
                    onHoverOut={() => setHovered(null)}
                    accessibilityRole="button"
                    accessibilityLabel={labelFor(c)}
                  >
                    {c.level > 0 && !c.future && (
                      <View
                        pointerEvents="none"
                        style={[styles.fill, { backgroundColor: theme.colors.primary, opacity: LEVEL_OPACITY[c.level] }]}
                      />
                    )}
                    <Text style={[styles.dayNum, c.level >= 3 && !c.future && { color: theme.colors.textInverse }]}>{c.day}</Text>
                  </Pressable>
                ),
              )}
            </View>
          ))}
        </View>
        <Text style={styles.caption} numberOfLines={2}>
          {caption}
        </Text>
        <Text style={styles.hint}>{t('analytics.monthCalHint')}</Text>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: { marginBottom: theme.spacing[5] },
  sectionTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[3] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  subtitle: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginBottom: theme.spacing[3] },
  grid: { width: '100%' as const },
  gridDesktop: { maxWidth: 560, alignSelf: 'center' as const },
  row: { flexDirection: 'row' as const, gap: GAP, marginBottom: GAP },
  slot: { flex: 1, aspectRatio: 1 },
  header: { flex: 1, textAlign: 'center' as const, ...theme.textStyles.caption, color: theme.colors.textTertiary },
  cell: { borderRadius: 6, alignItems: 'center' as const, justifyContent: 'center' as const, overflow: 'hidden' as const },
  cellEmpty: { backgroundColor: theme.colors.surfaceSecondary },
  cellFuture: { backgroundColor: 'transparent' },
  fill: { ...({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const) },
  dayNum: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  caption: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginTop: theme.spacing[2], minHeight: 32 },
  hint: { ...theme.textStyles.caption, fontSize: 10, color: theme.colors.textTertiary },
});
