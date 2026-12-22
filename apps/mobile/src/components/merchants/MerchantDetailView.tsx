import { useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { useStyles, useTheme, type Theme } from '@/theme';
import { InteractiveBarChart } from '@/components/interactive-charts';
import { ExpenseListItem } from '@/components/expenses/ExpenseListItem';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { useMerchantDetail } from '@/features/merchants/useMerchantDetail';
import { capBar } from '@/features/merchants/merchantCapDisplay';
import { useMerchantRulesStore } from '@/stores/merchantRulesStore';
import { useCategoryStore } from '@/stores/categoryStore';

const noop = () => {};

/**
 * One merchant: lifetime figures, a 12-month trend, the rule and cap that apply, and
 * every purchase. One component, two layouts — at desktop width the figures and trend
 * sit beside the purchase list (component-level split, never route-level).
 */
export function MerchantDetailView({ merchant }: { merchant: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { width } = useWindowDimensions();
  const desktop = isDesktopWeb(width);
  const { detail, rule, cap, displayCurrency } = useMerchantDetail(merchant);
  const ruleCategory = useCategoryStore((s) => s.categories.find((c) => c.id === rule?.categoryId));
  const rulePaused = !!rule && (ruleCategory ? !!ruleCategory.isArchived : !!rule.categoryArchived);
  const isRulesLoaded = useMerchantRulesStore((s) => s.isLoaded);
  const loadRules = useMerchantRulesStore((s) => s.loadRules);
  useEffect(() => {
    if (!isRulesLoaded) loadRules();
  }, [isRulesLoaded, loadRules]);

  const money = (v: number) => formatCurrency(v, displayCurrency);
  const day = (d: string | null) => (d ? formatDate(d, undefined, getIntlLocale()) : '—');
  const manage = () => router.push('/settings/merchants');

  const stat = (label: string, value: string) => (
    <View style={styles.stat} key={label}>
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const summary = (
    <View>
      <View style={styles.card}>
        <Text style={styles.lifetimeLabel}>{t('merchantDetail.lifetime')}</Text>
        <Text style={styles.lifetimeValue}>{money(detail.lifetimeTotal)}</Text>
        <View style={styles.statGrid}>
          {stat(t('merchantDetail.thisYear'), money(detail.yearTotal))}
          {stat(t('merchantDetail.averageBasket'), money(detail.averageBasket))}
          {stat(t('merchantDetail.visits'), String(detail.visits))}
          {stat(t('merchantDetail.firstPurchase'), day(detail.firstDate))}
          {stat(t('merchantDetail.lastPurchase'), day(detail.lastDate))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('merchantDetail.trend')}</Text>
        <InteractiveBarChart
          data={detail.months.map((m) => ({
            label: new Date(m.year, m.month - 1, 1).toLocaleDateString(getIntlLocale(), { month: 'narrow' }),
            value: m.total,
            id: m.key,
          }))}
          height={160}
          animate={false}
          formatValue={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))}
        />
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>{t('merchantDetail.rules')}</Text>
          <TouchableOpacity onPress={manage} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.link}>{t('merchantDetail.manage')}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.body}>
          {rule ? t('merchantDetail.ruleCategory', { category: rule.categoryName }) : t('merchantDetail.noRule')}
        </Text>
        {rulePaused ? <Text style={styles.body}>{t('categories.archive.rulePaused')}</Text> : null}
        {cap ? (
          <View style={styles.capBlock}>
            <Text style={styles.body}>
              {t('merchantDetail.cap', { spent: formatCurrency(cap.spent, cap.currencyCode), amount: formatCurrency(cap.amount, cap.currencyCode) })}
            </Text>
            <View style={styles.capTrack}>
              <View
                style={[
                  styles.capFill,
                  {
                    width: `${capBar(cap.percentUsed).fill * 100}%`,
                    backgroundColor: capBar(cap.percentUsed).over ? theme.colors.danger : theme.colors.primary,
                  },
                ]}
              />
            </View>
          </View>
        ) : (
          <Text style={styles.muted}>{t('merchantDetail.noCap')}</Text>
        )}
      </View>
    </View>
  );

  const purchases = (
    <View>
      <Text style={styles.sectionTitle}>{t('merchantDetail.purchases', { count: detail.visits })}</Text>
      {detail.rows.length === 0 ? (
        <Text style={styles.muted}>{t('merchantDetail.empty')}</Text>
      ) : (
        detail.rows.map((item) => (
          <ExpenseListItem
            key={item.id}
            item={item}
            isMultiSelect={false}
            isSelected={false}
            onToggleSelect={noop}
            onLongPress={noop}
          />
        ))
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: detail.label }} />
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, desktop && styles.contentDesktop]}>
        {desktop ? (
          <View style={styles.columns}>
            <View style={styles.leftCol}>{summary}</View>
            <View style={styles.rightCol}>{purchases}</View>
          </View>
        ) : (
          <>
            {summary}
            {purchases}
          </>
        )}
      </ScrollView>
    </>
  );
}

const createStyles = (theme: Theme) => ({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[8] },
  contentDesktop: { maxWidth: 1100, width: '100%' as const, alignSelf: 'center' as const },
  columns: { flexDirection: 'row' as const, gap: theme.spacing[5], alignItems: 'flex-start' as const },
  leftCol: { flex: 5 },
  rightCol: { flex: 6 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  lifetimeLabel: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  lifetimeValue: { ...theme.textStyles.h1, color: theme.colors.textPrimary, marginBottom: theme.spacing[3] },
  statGrid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[3] },
  stat: { minWidth: 110, flexGrow: 1, flexBasis: '30%' as const },
  statValue: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  statLabel: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  sectionTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[3] },
  rowBetween: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  body: { ...theme.textStyles.bodyLarge, color: theme.colors.textPrimary, marginBottom: theme.spacing[2] },
  muted: { ...theme.textStyles.bodyMedium, color: theme.colors.textTertiary },
  capBlock: { marginTop: theme.spacing[1] },
  capTrack: { height: 8, borderRadius: 4, backgroundColor: theme.colors.border, overflow: 'hidden' as const },
  capFill: { height: 8, borderRadius: 4 },
});
