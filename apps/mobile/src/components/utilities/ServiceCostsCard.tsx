import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { ServiceBill, ServiceCostSummary } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { planTitle, serviceLabelKey } from '@/features/installments/servicePlan';
import { useAccountStore } from '@/stores/accountStore';
import { BillServicePicker } from './BillServicePicker';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  costs: ServiceCostSummary;
  /** `analytics` adds the link to the Utilities screen; the figures are the same. */
  variant: 'analytics' | 'screen';
  /** A bill was moved to another service: read the figures again. */
  onChanged: () => void;
}

/** `YYYY-MM` as a local month name; never `new Date(string)`, which reads it as UTC. */
function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(getIntlLocale(), { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}

/**
 * Each household service with its cost over 12 months; a tap opens the bills behind it, and a tap on a bill
 * says what it is for. Phone and desktop.
 */
export function ServiceCostsCard({ costs, variant, onChanged }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const [open, setOpen] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const day = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short' });
  const money = (n: number) => formatCurrency(n, costs.currencyCode);
  const max = Math.max(...costs.services.map((s) => s.total), 0.01);

  const toggle = (key: string) => {
    setPicking(null);
    setOpen(open === key ? null : key);
  };
  const billRow = (b: ServiceBill, i: number, service: string) => {
    const { expenseId } = b;
    const title = b.title ? planTitle(b.title, null, t) : t('utilities.costs.untitled');
    const [y, m, d] = b.date.split('-').map(Number);
    return (
      <View key={expenseId ?? `plan${i}`}>
        <Pressable
          style={styles.billRow}
          disabled={!expenseId}
          onPress={() => setPicking(picking === expenseId ? null : expenseId)}
          accessibilityRole="button"
          accessibilityState={{ expanded: picking === expenseId && !!expenseId, disabled: !expenseId }}
          accessibilityLabel={`${title} ${money(b.amount)}`}
        >
          <View style={styles.billText}>
            <Text style={styles.billTitle} numberOfLines={1}>{title}</Text>
            <Text style={styles.muted}>{day.format(new Date(y, m - 1, d))}</Text>
          </View>
          <Text style={styles.monthAmount}>{money(b.amount)}</Text>
          <Ionicons name="ellipsis-horizontal" size={16} color={expenseId ? theme.colors.textTertiary : 'transparent'} />
        </Pressable>
        {expenseId && picking === expenseId ? (
          <BillServicePicker
            expenseId={expenseId}
            current={service}
            canEdit={canEdit}
            onDone={() => {
              setPicking(null);
              onChanged();
            }}
          />
        ) : null}
      </View>
    );
  };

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
              onPress={() => toggle(s.service)}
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
                <View key={m.month} style={styles.monthBlock}>
                  <View style={styles.monthRow}>
                    <Text style={styles.month}>{monthLabel(m.month)}</Text>
                    <Text style={styles.monthAmount}>{money(m.amount)}</Text>
                  </View>
                  {m.bills.map((b, i) => billRow(b, i, s.service))}
                </View>
              ))}
          </View>
        );
      })}
      {costs.ignored.length > 0 && (
        <View>
          <Pressable
            style={styles.ignoredRow}
            onPress={() => toggle('ignored')}
            accessibilityRole="button"
            accessibilityState={{ expanded: open === 'ignored' }}
          >
            <Text style={styles.month}>{t('utilities.costs.ignored', { count: costs.ignored.length })}</Text>
            <Ionicons name={open === 'ignored' ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textTertiary} />
          </Pressable>
          {open === 'ignored' && costs.ignored.map((b, i) => billRow(b, i, 'none'))}
        </View>
      )}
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
  monthBlock: { marginBottom: theme.spacing[2] },
  monthRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, paddingVertical: theme.spacing[1], paddingRight: theme.spacing[8] },
  month: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  billRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3], minHeight: 44, paddingLeft: theme.spacing[3] },
  billText: { flex: 1, minWidth: 0 },
  billTitle: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  ignoredRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, minHeight: 44 },
  monthAmount: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
});
