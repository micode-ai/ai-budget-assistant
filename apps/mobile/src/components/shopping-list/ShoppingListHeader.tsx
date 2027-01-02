import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface ShoppingListHeaderProps {
  activeListName: string;
  canShare: boolean;
  checkedCount: number;
  onOpenSwitcher: () => void;
  onOpenTemplates: () => void;
  onShare: () => void;
  onClearChecked: () => void;
}

/** List switcher pill, templates and share buttons, and the clear-checked action. */
export function ShoppingListHeader({
  activeListName,
  canShare,
  checkedCount,
  onOpenSwitcher,
  onOpenTemplates,
  onShare,
  onClearChecked,
}: ShoppingListHeaderProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.listHeaderRow}>
      <View style={styles.listHeaderLeft}>
        <TouchableOpacity
          style={styles.switcherPill}
          onPress={onOpenSwitcher}
          hitSlop={8}
          accessibilityLabel={t('shoppingList.switchList')}
        >
          <Text style={styles.switcherPillText} numberOfLines={1}>
            {activeListName}
          </Text>
          <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.templatesIconBtn}
          onPress={onOpenTemplates}
          hitSlop={8}
          accessibilityLabel={t('shoppingList.templates')}
        >
          <Ionicons name="bookmark-outline" size={18} color={theme.colors.primary} />
        </TouchableOpacity>

        {canShare && (
          <TouchableOpacity
            style={styles.templatesIconBtn}
            onPress={onShare}
            hitSlop={8}
            accessibilityLabel={t('shoppingList.shareList')}
          >
            <Ionicons name="share-social-outline" size={18} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {checkedCount > 0 && (
        <TouchableOpacity style={styles.clearCheckedBtn} onPress={onClearChecked} hitSlop={8}>
          <Ionicons name="close-circle-outline" size={16} color={theme.colors.primary} />
          <Text style={styles.clearCheckedText} numberOfLines={1}>
            {t('shoppingList.clearChecked')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  // The clear-checked action lives beside the list switcher, NOT in the header.
  // In the header it was `theme.colors.primary` text on a `theme.colors.primary`
  // header (see `headerStyle` in app/_layout.tsx) — orange on orange, invisible —
  // and, being a long label in most locales, it squeezed the centred
  // title down to "Lista zaku...". Down here it sits on `surface` and reads.
  listHeaderRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    // On a narrow phone the clear-checked label moves below instead of cutting the list name to a letter.
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[3],
  },
  // Groups the switcher + templates buttons so `justifyContent: space-between`
  // above only ever splits the row into two slots (this group vs. the
  // conditional clear-checked button) — a bare third sibling would let
  // space-between spread it into the middle of the row instead of hugging
  // the switcher pill.
  listHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: '100%' as const,
  },
  templatesIconBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  clearCheckedBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 1,
    marginLeft: 'auto' as const,
    gap: theme.spacing[1],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[1],
  },
  clearCheckedText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flexShrink: 1 },
  switcherPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[2],
    flexShrink: 1,
    maxWidth: '100%' as const,
  },
  switcherPillText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.semiBold,
    flexShrink: 1,
  },
});
