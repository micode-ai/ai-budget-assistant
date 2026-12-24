import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface ShoppingBottomBarProps {
  hasItems: boolean;
  /** Unchecked items the price comparison can work with. */
  comparableCount: number;
  onAddItem: () => void;
  bottomInset: number;
}

/** Add item, compare prices and map, pinned under the list. */
export function ShoppingBottomBar({
  hasItems,
  comparableCount,
  onAddItem,
  bottomInset,
}: ShoppingBottomBarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={[styles.bottomBar, { paddingBottom: Math.max(bottomInset, 12) }]}>
      <View style={styles.bottomBarRow}>
        <TouchableOpacity style={styles.addBtn} onPress={onAddItem}>
          <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
          <Text style={styles.addBtnText} numberOfLines={1}>
            {t('shoppingList.addItem')}
          </Text>
        </TouchableOpacity>
        {hasItems && (
          <View style={styles.compareGroup}>
            <TouchableOpacity
              style={[styles.compareBtn, comparableCount === 0 && styles.compareBtnDisabled]}
              onPress={() => router.push('/shopping-list/compare')}
              disabled={comparableCount === 0}
            >
              <Ionicons name="storefront-outline" size={18} color={theme.colors.textInverse} />
              <Text style={styles.compareBtnText} numberOfLines={1}>
                {t('shoppingList.compareCta')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mapIconBtn}
              onPress={() => router.push('/shopping-list/map')}
              accessibilityLabel={t('shoppingList.mapTitle')}
            >
              <Ionicons name="map-outline" size={22} color={theme.colors.primary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  bottomBar: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  // Three controls, two of them with labels that are long in most
  // locales, do not fit one 360dp row. They used to be forced into one anyway:
  // `addBtn` had no flex at all, and React Native (unlike the web) defaults
  // `flexShrink` to 0, so it never gave ground; `compareBtn` had `flex: 1`
  // (basis 0) and absorbed the entire shortfall. Its content then overflowed
  // its own box — RN does not clip by default — so in Polish the storefront
  // icon spilled left across the neighbouring button's border and the label
  // wrapped onto a second line.
  //
  // So the row is allowed to WRAP instead. Both sides size from their content
  // (`flexBasis: 'auto'`) and carry a `minWidth`, so on a narrow screen or in a
  // long language the compare group drops to its own line and each control gets
  // full width; on a wide screen it stays a single row. `compareGroup` keeps the
  // map button welded to the compare button so wrapping can never strand it
  // alone on a line of its own.
  bottomBarRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    rowGap: theme.spacing[2],
    columnGap: theme.spacing[2],
  },
  addBtn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    minWidth: 150,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    paddingVertical: theme.spacing[3.5],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  addBtnText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flexShrink: 1 },
  compareGroup: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    minWidth: 200,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  compareBtn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
  },
  compareBtnDisabled: { opacity: 0.45 },
  compareBtnText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textInverse,
    flexShrink: 1,
  },
  mapIconBtn: {
    width: 48,
    height: 48,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
});
