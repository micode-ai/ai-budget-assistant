import { Linking, View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { ShoppingListItem } from '@budget/shared-types';
import { linkHost } from '@/features/shopping-list/itemLink';
import { lineTotal } from '@/features/shopping-list/listTotals';
import { useItemPhoto } from '@/features/shopping-list/useItemPhoto';
import { ItemPhotoThumb } from './ItemPhotoThumb';
import { useTheme, useStyles, type Theme } from '@/theme';

interface ShoppingListRowProps {
  item: ShoppingListItem;
  currency: string;
  isLast: boolean;
  onToggle: (itemId: string) => void;
  onEdit: (itemId: string) => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemove: (itemId: string) => void;
}

/** One item of a shopping list: tick box, photo, label, note, link, price line, quantity stepper, delete. */
export function ShoppingListRow({
  item,
  currency,
  isLast,
  onToggle,
  onEdit,
  onUpdateQuantity,
  onRemove,
}: ShoppingListRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const photoUri = useItemPhoto(item.id, item.photoKey ?? null);
  const host = linkHost(item.linkUrl);

  return (
    <>
      <View style={styles.row}>
        <TouchableOpacity
          onPress={() => onToggle(item.id)}
          hitSlop={8}
          style={styles.checkboxTouch}
        >
          <View style={[styles.checkbox, item.isChecked && styles.checkboxChecked]}>
            {item.isChecked && (
              <Ionicons name="checkmark" size={14} color={theme.colors.textInverse} />
            )}
          </View>
        </TouchableOpacity>

        {!!item.photoKey && <ItemPhotoThumb uri={photoUri} size={44} label={item.rawLabel} />}

        <View style={styles.labelTouch}>
          <TouchableOpacity onPress={() => onToggle(item.id)} activeOpacity={0.7}>
            <Text style={[styles.label, item.isChecked && styles.labelChecked]} numberOfLines={2}>
              {item.rawLabel}
            </Text>
          </TouchableOpacity>
          {!!item.note && (
            <TouchableOpacity onPress={() => onEdit(item.id)} activeOpacity={0.7}>
              <Text style={styles.noteText} numberOfLines={2}>
                {item.note}
              </Text>
            </TouchableOpacity>
          )}
          {host && (
            <TouchableOpacity
              onPress={() => {
                Linking.openURL(item.linkUrl!).catch((e) => console.warn('Shopping item link not opened:', e));
              }}
              hitSlop={{ top: 4, bottom: 4, left: 0, right: 8 }}
              style={styles.linkTouch}
              accessibilityRole="link"
              accessibilityLabel={`${t('shoppingList.itemLink')}: ${host}`}
            >
              <Ionicons name="open-outline" size={14} color={theme.colors.textLink} />
              <Text style={styles.linkText} numberOfLines={1}>
                {host}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => onEdit(item.id)}
            hitSlop={{ top: 4, bottom: 8, left: 0, right: 8 }}
            style={styles.priceTouch}
            accessibilityRole="button"
            accessibilityLabel={t('shoppingList.priceTitle')}
          >
            {item.unitPrice != null ? (
              <Text
                style={[styles.priceText, item.isChecked && styles.priceTextChecked]}
                numberOfLines={1}
              >
                {item.quantity !== 1
                  ? t('shoppingList.priceLine', {
                      price: formatCurrency(item.unitPrice, currency),
                      qty: item.quantity,
                      total: formatCurrency(lineTotal(item) ?? 0, currency),
                    })
                  : formatCurrency(item.unitPrice, currency)}
              </Text>
            ) : (
              <Text style={styles.addPriceText} numberOfLines={1}>
                {t('shoppingList.addPrice')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.stepper} accessibilityLabel={t('shoppingList.quantity')}>
          <TouchableOpacity
            onPress={() => onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
            hitSlop={8}
            disabled={item.quantity <= 1}
          >
            <Ionicons
              name="remove-circle-outline"
              size={22}
              color={item.quantity <= 1 ? theme.colors.textDisabled : theme.colors.primary}
            />
          </TouchableOpacity>
          <Text style={styles.qtyText}>{item.quantity}</Text>
          <TouchableOpacity
            onPress={() => onUpdateQuantity(item.id, item.quantity + 1)}
            hitSlop={8}
          >
            <Ionicons name="add-circle-outline" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => onRemove(item.id)} hitSlop={8} style={styles.trashTouch}>
          <Ionicons name="trash-outline" size={19} color={theme.colors.danger} />
        </TouchableOpacity>
      </View>
      {!isLast && <View style={styles.divider} />}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[3],
  },
  checkboxTouch: { flexShrink: 0 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  checkboxChecked: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  labelTouch: { flex: 1 },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  labelChecked: { color: theme.colors.textTertiary, textDecorationLine: 'line-through' as const },
  priceTouch: { alignSelf: 'flex-start' as const, marginTop: theme.spacing[0.5] },
  linkTouch: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    maxWidth: '100%' as const,
    gap: theme.spacing[1],
    marginTop: theme.spacing[0.5],
  },
  linkText: { ...theme.textStyles.bodySm, color: theme.colors.textLink, flexShrink: 1 },
  noteText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[0.5],
  },
  priceText: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  priceTextChecked: { color: theme.colors.textTertiary },
  addPriceText: { ...theme.textStyles.bodySm, color: theme.colors.primary },
  stepper: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    flexShrink: 0,
  },
  qtyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    minWidth: 18,
    textAlign: 'center' as const,
  },
  trashTouch: { flexShrink: 0 },
  divider: { height: 1, backgroundColor: theme.colors.divider },
});
