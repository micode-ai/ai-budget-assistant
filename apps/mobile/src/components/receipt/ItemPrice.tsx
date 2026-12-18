import { View, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { itemNetPrice, lineDiscountOf, summarizeItemDiscounts } from '@/features/expenses/itemDiscount';

/**
 * ABA-986: a receipt line's price with and without its own discount, shared by
 * the scan confirm card (`ReceiptItemsEditor`), the expense detail
 * (`ExpenseItemsSection`, also inside the desktop `ExpenseDialog`).
 *
 * A line without a discount renders exactly as it did before — one figure.
 */

interface PricedLine {
  totalPrice: number;
  lineDiscount?: number | null;
}

const money = (amount: number, currencyCode: string) => formatCurrency(amount, (currencyCode || 'USD') as Currency);

/** The paid price, with the shelf price struck through beside it when the line had a discount. */
export function ItemPrice({
  item,
  currencyCode,
  style,
}: {
  item: PricedLine;
  currencyCode: string;
  /** The price text style of the host list. */
  style: StyleProp<TextStyle>;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const discount = lineDiscountOf(item);
  if (discount == null) return <Text style={style}>{money(item.totalPrice, currencyCode)}</Text>;

  const paid = money(itemNetPrice(item), currencyCode);
  const regular = money(item.totalPrice, currencyCode);
  return (
    <View
      style={styles.priceColumn}
      accessible
      accessibilityLabel={t('receipt.itemPriceDiscountedA11y', { paid, regular })}
    >
      <Text style={style}>{paid}</Text>
      <Text style={styles.regularPrice}>{regular}</Text>
    </View>
  );
}

/** "Discount −2.00" under the line's name; nothing when it had none. */
export function ItemDiscountLabel({ item, currencyCode }: { item: PricedLine; currencyCode: string }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const discount = lineDiscountOf(item);
  if (discount == null) return null;
  return <Text style={styles.discountLabel}>{t('receipt.lineDiscount', { amount: money(discount, currencyCode) })}</Text>;
}

/**
 * The totals row under the list: shelf total, every discount and the part of it
 * that belongs to no line. Nothing for a receipt without any discount.
 */
export function ItemDiscountSummary({
  items,
  receiptDiscount,
  currencyCode,
}: {
  items: ReadonlyArray<PricedLine>;
  receiptDiscount: number | null | undefined;
  currencyCode: string;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const summary = summarizeItemDiscounts(items, receiptDiscount);
  if (!summary) return null;
  return (
    <View style={styles.summary}>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>{t('receipt.beforeDiscounts')}</Text>
        <Text style={styles.summaryValue}>{money(summary.gross, currencyCode)}</Text>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>
          {summary.lineDiscounts > 0 && summary.basketDiscount > 0
            ? t('receipt.discountsWithBasket', { amount: money(summary.basketDiscount, currencyCode) })
            : t('receipt.discounts')}
        </Text>
        <Text style={styles.summaryDiscount}>−{money(summary.totalDiscount, currencyCode)}</Text>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  priceColumn: {
    alignItems: 'flex-end' as const,
  },
  regularPrice: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textTertiary,
    textDecorationLine: 'line-through' as const,
  },
  discountLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    color: theme.colors.success,
    marginTop: 2,
  },
  summary: {
    marginTop: theme.spacing[2],
    paddingTop: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: theme.spacing[1],
  },
  summaryRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
  },
  summaryLabel: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  summaryValue: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  summaryDiscount: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    color: theme.colors.success,
  },
});
