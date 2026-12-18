import { useState } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency, type ReceiptCategorySplit } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { MerchantInput } from '@/components/MerchantInput';
import { PaymentMethodField } from '@/components/expenses/create/PaymentMethodField';
import type { PaymentMethod } from '@budget/shared-types';
import PriceFindingsCard from '@/components/receipt/PriceFindingsCard';
import DuplicateReceiptBanner from '@/components/receipt/DuplicateReceiptBanner';
import CategorySplitChips from '@/components/receipt/CategorySplitChips';
import ReceiptItemsEditor, { type ReceiptLineChildren } from '@/components/receipt/ReceiptItemsEditor';
import { ReceiptImageViewer } from '@/components/receipt/ReceiptImageViewer';
import type { ReceiptItem, ScannedReceipt } from '@/features/receipt/useReceiptScanner';
import { fontFamilies } from '@/theme/typography';

type EditableItemFields = Pick<ReceiptItem, 'description' | 'quantity' | 'unitPrice' | 'totalPrice' | 'lineDiscount'>;

interface Props {
  scannedReceipt: ScannedReceipt | null;
  imageUri: string | null;
  isPdf: boolean;
  merchant: string;
  onMerchantChange: (text: string) => void;
  /** "Paid by", prefilled from what the receipt prints; the user may change or clear it. */
  payMethod: PaymentMethod | null;
  payCard: string;
  onPayMethod: (m: PaymentMethod | null) => void;
  onPayCard: (text: string) => void;
  /** Local, editable copy of the receipt's line items (ABA
   * receipt-line-item-editing) — from `useReceiptCategorySplit`, NOT
   * `scannedReceipt.receiptItems` directly. */
  items: ReceiptItem[];
  onEditItem: (index: number, patch: Partial<EditableItemFields>) => void;
  onAddItem: (item: EditableItemFields) => void;
  onRemoveItem: (index: number) => void;
  /** Child costs: per-line "For" pickers; undefined (no children) draws none. */
  lineChildren?: ReceiptLineChildren;
  currentSplits: ReceiptCategorySplit[];
  splitDropped: boolean;
  /** `sheetItems.length` from `useReceiptCategorySplit` — whether there are any
   * receipt lines to assign at all (see `CategorySplitChips`'s `hasItems`). */
  sheetItemsLength: number;
  onOpenSplitSheet: () => void;
  saveImage: boolean;
  onToggleSaveImage: () => void;
  /** Opens a saved expense the scan probably duplicates (ABA-603). */
  onOpenDuplicate: (expenseId: string) => void;
  /** "Merge with the bank's record" — shown only when the match is a bank copy. */
  mergeWithBank: boolean;
  onToggleMergeWithBank: () => void;
  onEdit: () => void;
  onConfirm: () => void;
  onRetry: () => void;
  /**
   * Long receipt read from 2+ photos whose lines do not add up to the total:
   * back to capturing the parts (they are dropped). When given, the card also
   * shows the mismatch warning. A single photo never sees either.
   */
  onRetakeParts?: () => void;
}

/**
 * The post-scan confirm card of `app/expense/receipt.tsx` (ABA-448) — the
 * receipt preview, editable amount/discount/deposit/description/merchant/
 * category/date fields, the category-split chips, the editable line-item
 * list (`ReceiptItemsEditor` — ABA receipt-line-item-editing), the
 * confidence indicator, the price-check findings, and the save-image/edit/
 * confirm/retry actions. Purely presentational; every field it shows and
 * every action it fires is owned by the screen (via
 * `useReceiptCategorySplit`/`useReceiptSave`).
 */
export default function ReceiptConfirmCard({
  scannedReceipt,
  imageUri,
  isPdf,
  merchant,
  onMerchantChange,
  payMethod,
  payCard,
  onPayMethod,
  onPayCard,
  items,
  onEditItem,
  onAddItem,
  onRemoveItem,
  lineChildren,
  currentSplits,
  splitDropped,
  sheetItemsLength,
  onOpenSplitSheet,
  saveImage,
  onToggleSaveImage,
  onOpenDuplicate,
  mergeWithBank,
  onToggleMergeWithBank,
  onEdit,
  onConfirm,
  onRetry,
  onRetakeParts,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [viewerVisible, setViewerVisible] = useState(false);
  const canView = !isPdf && !!imageUri;

  return (
    <View style={styles.confirmContainer}>
      <Text style={styles.confirmTitle}>{t('receipt.scannedTitle')}</Text>

      {canView && (
        <TouchableOpacity
          onPress={() => setViewerVisible(true)}
          activeOpacity={0.8}
          accessibilityRole="imagebutton"
          accessibilityLabel={t('receiptViewer.open')}
        >
          <Image source={{ uri: imageUri }} style={styles.receiptImage} />
        </TouchableOpacity>
      )}

      <ReceiptImageViewer
        visible={viewerVisible && canView}
        uri={imageUri}
        onClose={() => setViewerVisible(false)}
      />

      <DuplicateReceiptBanner
        match={scannedReceipt?.possibleDuplicate}
        onOpen={onOpenDuplicate}
        mergeWithBank={mergeWithBank}
        onToggleMergeWithBank={onToggleMergeWithBank}
      />

      <View style={styles.expenseCard}>
        <View style={styles.expenseRow}>
          <Text style={styles.expenseLabel}>{t('receipt.totalAmount')}</Text>
          <Text style={styles.expenseAmount}>
            {formatCurrency(
              scannedReceipt?.amount || 0,
              (scannedReceipt?.currencyCode || 'USD') as Currency
            )}
          </Text>
        </View>

        {scannedReceipt?.discountAmount != null && scannedReceipt.discountAmount > 0 && (
          <View style={styles.expenseRow}>
            <Text style={styles.expenseLabel}>{t('receipt.discount')}</Text>
            <Text style={[styles.expenseValue, { color: theme.colors.success }]}>
              -{formatCurrency(
                scannedReceipt.discountAmount,
                (scannedReceipt?.currencyCode || 'USD') as Currency
              )}
            </Text>
          </View>
        )}

        {scannedReceipt?.depositAmount != null && scannedReceipt.depositAmount > 0 && (
          <View style={styles.expenseRow}>
            <Text style={styles.expenseLabel}>{t('receipt.deposit')}</Text>
            <Text style={styles.expenseValue}>
              {formatCurrency(
                scannedReceipt.depositAmount,
                (scannedReceipt?.currencyCode || 'USD') as Currency
              )}
            </Text>
          </View>
        )}

        <View style={styles.expenseRow}>
          <Text style={styles.expenseLabel}>{t('receipt.description')}</Text>
          <Text style={styles.expenseValue}>{scannedReceipt?.description}</Text>
        </View>

        <View style={styles.merchantField}>
          <MerchantInput value={merchant} onChangeText={onMerchantChange} />
        </View>

        <View style={styles.merchantField}>
          <PaymentMethodField method={payMethod} card={payCard} onMethod={onPayMethod} onCard={onPayCard} />
        </View>

        <View style={styles.expenseRow}>
          <Text style={styles.expenseLabel}>{t('receipt.category')}</Text>
          <Text style={styles.expenseValue}>
            {scannedReceipt?.categorySuggestion || t('common.uncategorized')}
          </Text>
        </View>

        {scannedReceipt?.date && (
          <View style={styles.expenseRow}>
            <Text style={styles.expenseLabel}>{t('receipt.date')}</Text>
            <Text style={styles.expenseValue}>
              {new Date(scannedReceipt.date + 'T12:00:00').toLocaleDateString(getIntlLocale())}
            </Text>
          </View>
        )}

        <CategorySplitChips
          splits={currentSplits}
          currencyCode={scannedReceipt?.currencyCode || 'USD'}
          hasItems={sheetItemsLength > 0}
          onPress={onOpenSplitSheet}
        />

        {splitDropped && currentSplits.length === 0 && (
          <Text style={styles.splitDroppedNote}>{t('receiptCategorySplit.dropped')}</Text>
        )}

        {/* The lines carry their categories, but the amounts did not add
            up to a split the server would publish. Saying so beats an
            empty block, and the editor below can still produce one. */}
        {!splitDropped && currentSplits.length === 0 && sheetItemsLength > 1 && (
          <Text style={styles.splitDroppedNote}>{t('receiptCategorySplit.notSplit')}</Text>
        )}

        <ReceiptItemsEditor
          items={items}
          currencyCode={scannedReceipt?.currencyCode || 'USD'}
          onEditItem={onEditItem}
          onAddItem={onAddItem}
          onRemoveItem={onRemoveItem}
          lineChildren={lineChildren}
          receiptDiscount={scannedReceipt?.discountAmount}
        />

        <View style={styles.confidenceRow}>
          <Ionicons
            name={
              scannedReceipt && scannedReceipt.confidence > 0.8
                ? 'checkmark-circle'
                : 'alert-circle'
            }
            size={16}
            color={
              scannedReceipt && scannedReceipt.confidence > 0.8 ? theme.colors.primary : theme.colors.warning
            }
          />
          <Text style={styles.confidenceText}>
            {scannedReceipt && scannedReceipt.confidence > 0.8 ? t('receipt.highConfidence') : t('receipt.mediumConfidence')}
          </Text>
        </View>
      </View>

      {onRetakeParts && (
        <View style={styles.partsWarning}>
          <Ionicons name="alert-circle" size={18} color={theme.colors.warning} />
          <Text style={styles.partsWarningText}>{t('receipt.partsMismatch')}</Text>
        </View>
      )}

      <PriceFindingsCard findings={scannedReceipt?.priceFindings ?? []} />

      {!isPdf && (
        <TouchableOpacity
          style={styles.saveImageCheckbox}
          onPress={onToggleSaveImage}
          activeOpacity={0.7}
        >
          <Ionicons
            name={saveImage ? 'checkbox' : 'square-outline'}
            size={24}
            color={saveImage ? theme.colors.primary : theme.colors.textTertiary}
          />
          <Text style={styles.saveImageText}>{t('receipt.saveImage')}</Text>
        </TouchableOpacity>
      )}

      <View style={styles.confirmActions}>
        <TouchableOpacity style={styles.editButton} onPress={onEdit}>
          <Ionicons name="pencil" size={24} color={theme.colors.primary} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.confirmButton} onPress={onConfirm}>
          <Ionicons name="checkmark" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
      </View>

      {onRetakeParts && (
        <TouchableOpacity style={styles.retryButton} onPress={onRetakeParts}>
          <Ionicons name="albums-outline" size={20} color={theme.colors.textSecondary} />
          <Text style={styles.retryButtonText}>{t('receipt.retakeParts')}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
        <Ionicons name="refresh" size={20} color={theme.colors.textSecondary} />
        <Text style={styles.retryButtonText}>{t('receipt.scanAgain')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  confirmContainer: {
    width: '100%' as const,
    alignItems: 'center' as const,
  },
  confirmTitle: {
    fontSize: 24,
    fontFamily: fontFamilies.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  receiptImage: {
    width: 120,
    height: 160,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing[5],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  expenseCard: {
    width: '100%' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[6],
  },
  expenseRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  expenseLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  expenseAmount: {
    fontSize: 24,
    fontFamily: fontFamilies.bold,
    color: theme.colors.textPrimary,
  },
  expenseValue: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
    maxWidth: '60%' as const,
    textAlign: 'right' as const,
  },
  splitDroppedNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textTertiary,
    fontStyle: 'italic' as const,
    marginTop: theme.spacing[2],
    marginBottom: theme.spacing[2],
    textAlign: 'center' as const,
  },
  confidenceRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingTop: theme.spacing[3],
    gap: theme.spacing[1.5],
  },
  confidenceText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  saveImageCheckbox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2.5],
    marginBottom: theme.spacing[5],
    paddingHorizontal: theme.spacing[2],
  },
  saveImageText: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  confirmActions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
    width: '100%' as const,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    gap: theme.spacing[2],
  },
  editButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.primary,
  },
  confirmButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
    gap: theme.spacing[2],
  },
  confirmButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
  retryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[3],
    gap: theme.spacing[1.5],
  },
  retryButtonText: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  partsWarning: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.warning,
    padding: theme.spacing[3],
    marginBottom: theme.spacing[5],
  },
  partsWarningText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  merchantField: {
    marginTop: theme.spacing[2],
  },
});
