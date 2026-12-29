import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { ServiceCostSummary } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { serviceLabelKey } from '@/features/installments/servicePlan';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  costs: ServiceCostSummary;
  /** `analytics` adds the link to the Utilities screen; the figures are the same. */
  variant: 'analytics' | 'screen';
}

/** `YYYY-MM` as a local month name; never `new Date(string)`, which reads it as UTC. */
function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(getIntlLocale(), { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}

/** Each household service with its cost over 12 months; a tap opens its months. Phone and desktop. */
export function ServiceCostsCard({ costs, variant }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState<string | null>(null);
  const money = (n: number) => formatCurrency(n, costs.currencyCode);
  const max = Math.max(...costs.services.map((s) => s.total), 0.01);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('utilities.costs.title')}</Text>
        {variant === 'analytics' && (
          <Pressable onPress={() => router.push('/utilities' as never)} accessibilityRole="link" hitSlop={8}>
            <Text style={styles.link}>{t('utilities.costs.open')}</Text>
          </Pressable>
        )}
      </View>
      <Text style={styles.muted}>{t('utilities.costs.total', { amount: money(costs.total) })}</Text>
      {costs.services.map((s) => {
        const label = t(serviceLabelKey(s.service));
        const expanded = open === s.service;
        return (
          <View key={s.service}>
            <Pressable
              style={styles.row}
              onPress={() => setOpen(expanded ? null : s.service)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`${label} ${money(s.total)}`}
            >
              <View style={styles.rowText}>
                <View style={styles.rowTop}>
                  <Text style={styles.label} numberOfLines={1}>{label}</Text>
                  <Text style={styles.amount}>{money(s.total)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${Math.max(2, Math.round((s.total / max) * 100))}%` }]} />
                </View>
              </View>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textTertiary} />
            </Pressable>
            {expanded &&
              [...s.months].reverse().map((m) => (
                <View key={m.month} style={styles.monthRow}>
                  <Text style={styles.month}>{monthLabel(m.month)}</Text>
                  <Text style={styles.monthAmount}>{money(m.amount)}</Text>
                </View>
              ))}
          </View>
        );
      })}
      {costs.fxApproximate && <Text style={styles.muted}>{t('utilities.fxApproximate')}</Text>}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    gap: theme.spacing[2],
    ...theme.shadows.sm,
  },
  header: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary, flexShrink: 1 },
  link: { ...theme.textStyles.bodySm, fontFamily: fontFamilies.semiBold, color: theme.colors.primary },
  muted: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3], paddingVertical: theme.spacing[2] },
  rowText: { flex: 1, minWidth: 0, gap: theme.spacing[1.5] },
  rowTop: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing[2] },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary, flexShrink: 1 },
  amount: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
  track: { height: 6, borderRadius: 3, backgroundColor: theme.colors.progressTrack },
  bar: { height: 6, borderRadius: 3, backgroundColor: theme.colors.primary },
  monthRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingVertical: theme.spacing[1], paddingRight: theme.spacing[8] },
  month: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  monthAmount: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
});
