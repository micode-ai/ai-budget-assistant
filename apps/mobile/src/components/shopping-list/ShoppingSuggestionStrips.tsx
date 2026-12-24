import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { RestockSuggestion, DealSuggestion } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface ShoppingSuggestionStripsProps {
  suggestions: RestockSuggestion[];
  deals: DealSuggestion[];
  onAddSuggestion: (suggestion: RestockSuggestion) => void;
  onAddDeal: (deal: DealSuggestion) => void;
}

/** The restock and deal chip strips above the list. Open to every member. */
export function ShoppingSuggestionStrips({
  suggestions,
  deals,
  onAddSuggestion,
  onAddDeal,
}: ShoppingSuggestionStripsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <>
      {suggestions.length > 0 && (
        <View style={styles.restockSection}>
          <Text style={styles.restockTitle}>{t('shoppingList.restockTitle')}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.restockRow}
          >
            {suggestions.map((s) => (
              <TouchableOpacity
                key={s.canonicalName}
                style={styles.restockChip}
                onPress={() => onAddSuggestion(s)}
              >
                <Ionicons name="refresh-outline" size={14} color={theme.colors.primary} />
                <Text style={styles.restockChipText} numberOfLines={1}>
                  {s.canonicalName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {deals.length > 0 && (
        <View style={styles.dealsSection}>
          <Text style={styles.dealsTitle}>{t('shoppingList.dealsTitle')}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dealsRow}
          >
            {deals.map((d) => (
              <TouchableOpacity
                key={`${d.canonicalName}-${d.merchant}`}
                style={styles.dealChip}
                onPress={() => onAddDeal(d)}
              >
                <View style={styles.dealChipTop}>
                  <Ionicons name="pricetag-outline" size={14} color={theme.colors.success} />
                  <Text style={styles.dealChipName} numberOfLines={1}>
                    {d.canonicalName}
                  </Text>
                </View>
                <View style={styles.dealChipBottom}>
                  <Text style={styles.dealChipPct}>
                    {t('shoppingList.dealDrop', { pct: d.dropPct })}
                  </Text>
                  <Text style={styles.dealChipMerchant} numberOfLines={1}>
                    {d.merchant}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  restockSection: { marginBottom: theme.spacing[3] },
  restockTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  restockRow: { gap: theme.spacing[2], paddingBottom: theme.spacing[0.5] },
  restockChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    maxWidth: 180,
  },
  restockChipText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.primary,
    fontFamily: fontFamilies.medium,
  },
  dealsSection: { marginBottom: theme.spacing[3] },
  dealsTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  dealsRow: { gap: theme.spacing[2], paddingBottom: theme.spacing[0.5] },
  dealChip: {
    backgroundColor: theme.colors.successLight,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    maxWidth: 200,
    gap: theme.spacing[1],
  },
  dealChipTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
  },
  dealChipName: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
    flexShrink: 1,
  },
  dealChipBottom: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  dealChipPct: {
    ...theme.textStyles.bodySm,
    color: theme.colors.success,
    fontFamily: fontFamilies.bold,
  },
  dealChipMerchant: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    flexShrink: 1,
  },
});
