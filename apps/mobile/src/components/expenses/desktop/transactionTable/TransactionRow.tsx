import { HIDDEN_AMOUNT, isHiddenExpense } from '@/features/expenses/privateExpense';
import { useAuthStore } from '@/stores/authStore';
import { memo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles } from '@/theme';
import { groupTransactionMark } from '@/features/groups/groupBudgetMirror';
import { rowId, type LedgerRow } from '@/features/expenses/desktopTable';
import { useHomeEquivalent } from '@/hooks/useHomeEquivalent';
import { useHasIncomeDocument } from '@/hooks/useIncomeDocumentMarks';
import { CommentCountBadge } from '@/components/transactionComments/CommentCountBadge';
import { RowCheckbox, RowMenuButton } from './tableControls';
import { createStyles } from './tableStyles';
import { rowDescription, rowCategoryId, rowAttribution, stopEventPropagation } from './rowHelpers';

interface Props {
  row: LedgerRow;
  /** Set when the table has no day headers (sorted by amount). */
  dateLabel?: string;
  categoryById: Map<string, { name: string; color?: string }>;
  canEdit: boolean;
  hovered: boolean;
  selected: boolean;
  /** Checkbox / "⋯" reveal: hover or either control's own focus. */
  revealed: boolean;
  checked: boolean;
  hasSelection: boolean;
  keyboardFocused: boolean;
  onPress: (row: LedgerRow) => void;
  onHoverIn: (id: string) => void;
  onHoverOut: (id: string) => void;
  onCheckboxPress: (id: string, event: unknown) => void;
  onControlFocus: (id: string) => void;
  onControlBlur: (id: string) => void;
  onOpenRowMenu: (row: LedgerRow, anchor: { x: number; y: number }) => void;
}

/**
 * One ledger row: checkbox, description, category + badges, attribution, amount, "⋯". Memoized: moving
 * the mouse sets state in the table, and every row used to redraw for it.
 */
export const TransactionRow = memo(function TransactionRow({
  row,
  dateLabel,
  categoryById,
  canEdit,
  hovered,
  selected,
  revealed,
  checked,
  hasSelection,
  keyboardFocused,
  onPress,
  onHoverIn,
  onHoverOut,
  onCheckboxPress,
  onControlFocus,
  onControlBlur,
  onOpenRowMenu,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const homeEquivalent = useHomeEquivalent();

  const id = rowId(row);
  const isIncome = row.kind === 'income';
  const hasDocument = useHasIncomeDocument(row.kind === 'income' ? row.income : null);
  const userId = useAuthStore((s) => s.user?.id);
  const hidden = row.kind === 'expense' && isHiddenExpense(row.expense, userId);
  const description = hidden
    ? t('privateExpense.title')
    : rowDescription(row) || t(isIncome ? 'nav.income' : 'dashboard.expense');
  const merchant = row.kind === 'expense' ? row.expense.merchant : undefined;
  const categoryId = rowCategoryId(row);
  const category = categoryId ? categoryById.get(categoryId) : undefined;
  const attribution = rowAttribution(row);
  const amount = row.kind === 'income' ? row.income.amount : row.expense.amount;
  const currencyCode = row.kind === 'income' ? row.income.currencyCode : row.expense.currencyCode;

  // Right-click anywhere on the row: anchor the menu at the pointer.
  const handleRowContextMenu = (event: unknown) => {
    const e = event as { preventDefault?: () => void; clientX?: number; clientY?: number } | null | undefined;
    e?.preventDefault?.();
    stopEventPropagation(event);
    onOpenRowMenu(row, { x: e?.clientX ?? 0, y: e?.clientY ?? 0 });
  };

  // The "⋯" button: anchor the menu under the button itself, not the pointer
  // — this is also how a keyboard (Enter-key) activation reaches the menu,
  // which carries no pointer position at all.
  const handleMenuButtonPress = (event: unknown) => {
    stopEventPropagation(event);
    let anchor = { x: 0, y: 0 };
    try {
      const e = event as { currentTarget?: { getBoundingClientRect?: () => { left: number; bottom: number } } } | null | undefined;
      const rect = e?.currentTarget?.getBoundingClientRect?.();
      if (rect) anchor = { x: rect.left, y: rect.bottom + 4 };
    } catch {
      // Never let anchor resolution crash a row click — `RowContextMenu`
      // clamps to the viewport regardless, so (0,0) still lands on-screen.
    }
    onOpenRowMenu(row, anchor);
  };

  const mark =
    row.kind === 'income' ? groupTransactionMark(row.income, 'income') : groupTransactionMark(row.expense, 'expense');

  return (
    <Pressable
      onPress={() => onPress(row)}
      onHoverIn={() => onHoverIn(id)}
      onHoverOut={() => onHoverOut(id)}
      accessibilityRole="button"
      style={[
        styles.row,
        hovered && styles.rowHovered,
        selected && styles.rowSelected,
        keyboardFocused && styles.rowKeyboardFocused,
      ]}
      {...(canEdit && !hidden ? ({ onContextMenu: handleRowContextMenu } as object) : {})}
    >
      {canEdit && (
        <View style={[styles.cellCheckbox, styles.alignCenter]}>
          {row.kind === 'expense' && (
            <RowCheckbox
              checked={checked}
              visible={revealed || hasSelection}
              onPress={(e) => onCheckboxPress(id, e)}
              onFocus={() => onControlFocus(id)}
              onBlur={() => onControlBlur(id)}
              theme={theme}
              accessibilityLabel={t('expensesDesktop.selectRow')}
            />
          )}
        </View>
      )}
      {/* Empty under a day header, which already carries the date (same column). */}
      <View style={styles.cellDate}>
        {dateLabel ? <Text style={styles.cellTextMuted}>{dateLabel}</Text> : null}
      </View>
      <View style={styles.cellDescription}>
        <View style={styles.descriptionLine}>
          <Text style={[styles.descriptionText, styles.descriptionTextShrink]} numberOfLines={1}>
            {description}
          </Text>
          {row.kind === 'expense' && row.expense.isRecurring ? (
            <Ionicons
              name="repeat-outline"
              size={14}
              color={theme.colors.textTertiary}
              accessibilityLabel={t('recurring.rowLabel')}
            />
          ) : null}
          {hasDocument ? (
            <Ionicons
              name="attach-outline"
              size={14}
              color={theme.colors.textTertiary}
              accessibilityLabel={t('incomeDocuments.rowLabel')}
            />
          ) : null}
        </View>
        {merchant ? (
          <Text style={styles.merchantText} numberOfLines={1}>
            {merchant}
          </Text>
        ) : null}
        <CommentCountBadge entityType={row.kind} item={row.kind === 'income' ? row.income : row.expense} />
      </View>
      <View style={styles.cellCategory}>
        {category ? (
          <View style={styles.categoryRow}>
            <View style={[styles.categoryDot, { backgroundColor: category.color || theme.colors.textDisabled }]} />
            <Text style={styles.cellText} numberOfLines={1}>
              {category.name}
            </Text>
          </View>
        ) : (
          <Text style={styles.cellTextMuted} numberOfLines={1}>
            {t('common.uncategorized')}
          </Text>
        )}
        {/* ABA-661: a budget-mirror share row, or a payment linked to a
            group leg (left out of totals), on both sides of the table. */}
        {mark ? (
          <Text style={styles.sourceBadge} numberOfLines={1}>
            {mark === 'share' ? t('groupBudget.badgeShare') : t('groupBudget.badgeLinked')}
          </Text>
        ) : null}
        {/* Origin badge — mirrors `ExpenseListItem`'s source badge on mobile.
            Only import / auto-captured / api sources get one. */}
        {!isIncome &&
        (row.expense.source === 'import' || row.expense.source === 'notification' || row.expense.source === 'api') ? (
          <Text style={styles.sourceBadge} numberOfLines={1}>
            {row.expense.source === 'import'
              ? t('expenseDetail.sourceImport')
              : row.expense.source === 'api'
                ? t('expenseDetail.sourceApi')
                : t('expenseDetail.sourceNotification')}
          </Text>
        ) : null}
      </View>
      <View style={styles.cellAccount}>
        <Text style={styles.cellText} numberOfLines={1}>
          {attribution || '—'}
        </Text>
      </View>
      <View style={[styles.cellAmount, styles.alignEnd]}>
        <Text
          style={[
            styles.amountText,
            { fontVariant: ['tabular-nums'] },
            { color: isIncome ? theme.colors.success : theme.colors.textPrimary },
          ]}
        >
          {isIncome ? '+' : '-'}
          {hidden ? HIDDEN_AMOUNT : formatCurrency(amount, currencyCode)}
        </Text>
        {!hidden && homeEquivalent(amount, currencyCode) ? (
          <Text style={styles.homeEquivalentText} numberOfLines={1}>
            {homeEquivalent(amount, currencyCode)}
          </Text>
        ) : null}
      </View>
      {canEdit && (
        <View style={[styles.cellMenu, styles.alignCenter]}>
          {!hidden && <RowMenuButton
            visible={revealed}
            onPress={handleMenuButtonPress}
            onFocus={() => onControlFocus(id)}
            onBlur={() => onControlBlur(id)}
            theme={theme}
            accessibilityLabel={t('expensesDesktop.rowActions')}
          />}
        </View>
      )}
    </Pressable>
  );
});
