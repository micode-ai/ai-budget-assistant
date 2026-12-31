import { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { getIntlLocale } from '@/i18n';
import { trackAction } from '@/services/telemetry';
import { Button } from '@/components/shared/Button';
import { ItemDiscountLabel, ItemDiscountSummary, ItemPrice } from '@/components/receipt/ItemPrice';
import { formatItemQuantityLine } from '@/features/receipt/itemEditing';
import {
  collapsedItemCount,
  type FirstReceiptResult as Result,
} from '@/features/receipt/firstReceipt';

export interface FirstReceiptActions {
  onScanAnother: () => void;
  onDone: () => void;
  /** Shopping-list entries this receipt checked off, when there were any. */
  shoppingList?: { count: number; onUndo: () => void };
}

interface Props extends FirstReceiptActions {
  result: Result;
}

/**
 * ABA-1126: what the first saved receipt gave the user. Drawn inside `ReceiptExpenseView`, so the
 * phone route and the desktop `ReceiptDialog` show the same thing. Shown once per user; later scans
 * end on the ordinary alert.
 */
export function FirstReceiptResult({ result, onScanAnother, onDone, shoppingList }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showAll, setShowAll] = useState(false);
  const [undone, setUndone] = useState(false);

  useEffect(() => {
    trackAction('first_receipt', 'started');
  }, []);

  const { items, currencyCode } = result;
  const money = (n: number) => formatCurrency(n, currencyCode as Currency);
  const visible = showAll ? items : items.slice(0, collapsedItemCount(items.length));
  const hidden = items.length - visible.length;
  const day = result.date.toLocaleDateString(getIntlLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={styles.container}>
      <Ionicons name="checkmark-circle" size={48} color={theme.colors.success} />
      <Text style={styles.title} accessibilityRole="header">
        {t('firstReceipt.title')}
      </Text>
      <Text style={styles.total}>{money(result.amount)}</Text>
      <Text style={styles.meta}>{[result.merchant, day].filter(Boolean).join(' · ')}</Text>

      {items.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('firstReceipt.itemsTitle')}</Text>
          {visible.map((item, index) => {
            // "1 × 4,99" beside 4,99 says nothing; the confirm card keeps it because it is editable there.
            const quantity =
              item.quantity === 1
                ? null
                : formatItemQuantityLine(item.quantity, item.unitPrice, money);
            return (
              <View key={index} style={styles.row}>
                <View style={styles.rowMain}>
                  <Text style={styles.name}>{item.description}</Text>
                  {quantity ? <Text style={styles.sub}>{quantity}</Text> : null}
                  <ItemDiscountLabel item={item} currencyCode={currencyCode} />
                </View>
                <ItemPrice item={item} currencyCode={currencyCode} style={styles.price} />
              </View>
            );
          })}
          {hidden > 0 && (
            <Button
              variant="ghost"
              size="sm"
              label={t('receipt.moreItems', { count: hidden })}
              onPress={() => setShowAll(true)}
            />
          )}
          <ItemDiscountSummary
            items={items}
            receiptDiscount={result.discountAmount}
            currencyCode={currencyCode}
          />
        </View>
      )}

      {result.noItemsRead && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('firstReceipt.noItemsTitle')}</Text>
          <Text style={styles.body}>{t('firstReceipt.noItemsBody')}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('receipt.category')}</Text>
        {result.categories.map((c, index) => (
          <View key={index} style={styles.row}>
            <Text style={[styles.name, styles.rowMain]}>{c.name || t('common.uncategorized')}</Text>
            <Text style={styles.price}>{money(c.amount)}</Text>
          </View>
        ))}
      </View>

      {shoppingList && !undone && (
        <View style={styles.shoppingList}>
          <Text style={[styles.body, styles.rowMain]}>
            {t('receipt.shoppingListChecked', { count: shoppingList.count })}
          </Text>
          <Button
            variant="ghost"
            size="sm"
            label={t('receipt.undoShoppingListCheck')}
            onPress={() => {
              setUndone(true);
              shoppingList.onUndo();
            }}
          />
        </View>
      )}

      {items.length > 0 && <Text style={styles.hint}>{t('firstReceipt.nextHint')}</Text>}

      <View style={styles.actions}>
        <Button
          icon="receipt-outline"
          label={t('receipt.scanAnother')}
          onPress={() => {
            trackAction('first_receipt', 'completed');
            onScanAnother();
          }}
        />
        <Button variant="ghost" label={t('common.done')} onPress={onDone} />
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    width: '100%' as const,
    maxWidth: 560,
    alignItems: 'center' as const,
  },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
    marginTop: theme.spacing[2],
  },
  total: {
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[2],
  },
  meta: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
    marginBottom: theme.spacing[5],
  },
  card: {
    width: '100%' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
  },
  cardTitle: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  rowMain: {
    flex: 1,
  },
  name: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  sub: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  price: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  body: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
  },
  shoppingList: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  hint: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
    marginBottom: theme.spacing[5],
  },
  actions: {
    width: '100%' as const,
    gap: theme.spacing[2],
  },
});
