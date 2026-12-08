import { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import type { NeedsWantsResponse } from '@budget/shared-types';

interface Props {
  data: NeedsWantsResponse;
  reload: () => void;
}

type Nature = 'essential' | 'flexible';

/**
 * Essential vs flexible spend of this month, a six-month trend and the
 * categories behind it; each row can be relabelled. Wording stays neutral: a
 * planning aid, never a verdict. docs/contracts/needs-vs-wants-split.md.
 */
export function NeedsWantsCard({ data, reload }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const [open, setOpen] = useState(false);
  const currency = data.baseCurrency;
  const cur = data.current;
  const sortedTotal = cur.essential + cur.flexible;
  const pct = cur.essentialPct;
  const maxMonth = Math.max(1, ...data.months.map((m) => m.essential + m.flexible + m.unsorted));

  const setNature = async (categoryId: string | null, next: Nature | null) => {
    if (!categoryId) return;
    try {
      await api.updateCategory(categoryId, { spendingNature: next });
      reload();
    } catch (err) {
      console.warn('Could not update category label', err);
    }
  };

  const natureColor = (n: Nature) => (n === 'essential' ? theme.colors.primary : theme.colors.warning);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('analytics.needsWantsTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.headline}>
          {pct === null
            ? t('analytics.needsWantsNoSorted')
            : t('analytics.needsWantsHeadline', { essential: Math.round(pct), flexible: Math.round(100 - pct) })}
        </Text>
        {sortedTotal > 0 && (
          <View style={styles.bar} accessibilityRole="image" accessibilityLabel={t('analytics.needsWantsTitle')}>
            <View style={{ flex: cur.essential, backgroundColor: natureColor('essential') }} />
            <View style={{ flex: cur.flexible, backgroundColor: natureColor('flexible') }} />
          </View>
        )}
        <View style={styles.legendRow}>
          <Text style={styles.legend}>{t('analytics.needsWantsEssential')}: {formatCurrency(cur.essential, currency)}</Text>
          <Text style={styles.legend}>{t('analytics.needsWantsFlexible')}: {formatCurrency(cur.flexible, currency)}</Text>
        </View>
        {cur.unsorted > 0 && (
          <Text style={styles.meta}>{t('analytics.needsWantsUnsorted', { amount: formatCurrency(cur.unsorted, currency) })}</Text>
        )}

        <View style={styles.trend}>
          {data.months.map((m) => {
            const total = m.essential + m.flexible + m.unsorted;
            const h = (total / maxMonth) * 56;
            const eh = total > 0 ? (m.essential / total) * h : 0;
            const fh = total > 0 ? (m.flexible / total) * h : 0;
            return (
              <View key={m.month} style={styles.trendCol}>
                <View style={{ height: 56, justifyContent: 'flex-end' as const }}>
                  <View style={{ height: Math.max(0, h - eh - fh), backgroundColor: theme.colors.border }} />
                  <View style={{ height: fh, backgroundColor: natureColor('flexible') }} />
                  <View style={{ height: eh, backgroundColor: natureColor('essential') }} />
                </View>
                <Text style={styles.trendLabel}>{m.month.slice(5)}</Text>
              </View>
            );
          })}
        </View>

        <TouchableOpacity onPress={() => setOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.link}>{open ? t('analytics.needsWantsHide') : t('analytics.needsWantsShow')}</Text>
        </TouchableOpacity>

        {open &&
          data.categories.map((c) => (
            <View key={c.categoryId ?? c.name} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.label} numberOfLines={1}>{c.icon ? `${c.icon} ` : ''}{c.name}</Text>
                <Text style={styles.meta}>{formatCurrency(c.amount, currency)}</Text>
              </View>
              {(['essential', 'flexible'] as const).map((n) => {
                const active = c.nature === n;
                return (
                  <TouchableOpacity
                    key={n}
                    disabled={!canEdit || !c.categoryId}
                    onPress={() => setNature(c.categoryId, active && c.source === 'user' ? null : n)}
                    style={[styles.chip, active && { backgroundColor: natureColor(n) }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: !canEdit }}
                  >
                    <Text style={[styles.chipText, active && { color: n === 'essential' ? theme.colors.textInverse : theme.colors.onSemantic }]}>
                      {t(n === 'essential' ? 'analytics.needsWantsEssential' : 'analytics.needsWantsFlexible')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        {data.fxApproximate && <Text style={styles.meta}>{t('analytics.billsFx')}</Text>}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: { marginBottom: theme.spacing[5] },
  sectionTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[3] },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.xl, padding: theme.spacing[4], ...theme.shadows.sm },
  headline: { ...theme.textStyles.bodyMedium, fontFamily: fontFamilies.semiBold, color: theme.colors.textPrimary, marginBottom: theme.spacing[2] },
  bar: { flexDirection: 'row' as const, height: 12, borderRadius: 6, overflow: 'hidden' as const, backgroundColor: theme.colors.border },
  legendRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, marginTop: theme.spacing[2] },
  legend: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  meta: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  trend: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: theme.spacing[2], marginVertical: theme.spacing[3] },
  trendCol: { flex: 1, alignItems: 'stretch' as const },
  trendLabel: { ...theme.textStyles.caption, color: theme.colors.textTertiary, textAlign: 'center' as const },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, paddingVertical: theme.spacing[2] },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2], paddingVertical: theme.spacing[2] },
  rowText: { flex: 1, minWidth: 0 },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  chip: { borderRadius: theme.borderRadius.md, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: theme.spacing[2], paddingVertical: theme.spacing[1] },
  chipText: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
});
