import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ImportRow } from '@budget/shared-types';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  item: ImportRow;
  checked: boolean;
  isTransfer: boolean;
  locale: string;
  onToggle: (idx: number) => void;
  /** De-select a row before handing it to the merge screen. */
  onDeselect: (idx: number) => void;
  /** The destination account already holds this line. */
  recorded: boolean;
  /** Name of the account that holds it, when it is not the current one. */
  recordedIn?: string;
  /** "House · Repairs"; absent when the server offered no accounts. */
  targetLabel?: string;
  onEditTarget?: (row: ImportRow) => void;
}

export default function ImportPreviewRow({
  item, checked, isTransfer: transferRow, locale, onToggle, onDeselect, recorded, recordedIn, targetLabel, onEditTarget,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isDisabled = recorded;
  // A line only its suggested account has can still be sent to another one.
  const canEditTarget = !!onEditTarget && !!targetLabel && !item.alreadyImported;
  const isTransfer = !isDisabled && checked && transferRow;
  // A possibleMerge row has at least one candidate in a different currency.
  // Default action = import as new (row stays selected). The user can open the
  // merge screen to merge with an existing record instead.
  const hasPossibleMerge = !isDisabled && item.kind === 'expense' && (item as any).possibleMerge === true;

    let kindIcon: React.ComponentProps<typeof Ionicons>['name'];
    let kindColor: string;
    if (item.kind === 'expense') {
      kindIcon = 'arrow-down-circle-outline';
      kindColor = theme.colors.danger;
    } else if (item.kind === 'income') {
      kindIcon = 'trending-up-outline';
      kindColor = theme.colors.success;
    } else {
      kindIcon = 'swap-horizontal-outline';
      kindColor = theme.colors.info;
    }

  return (
      <TouchableOpacity
        style={[styles.row, isDisabled && styles.rowDisabled]}
        onPress={() => !isDisabled && onToggle(item.idx)}
        activeOpacity={isDisabled ? 1 : 0.7}
      >
        <Ionicons
          name={checked ? 'checkbox-outline' : 'square-outline'}
          size={22}
          color={isDisabled ? theme.colors.textDisabled : theme.colors.primary}
          style={styles.checkbox}
        />

        <View style={[styles.kindIconContainer, { backgroundColor: kindColor + '18' }]}>
          <Ionicons name={kindIcon} size={18} color={kindColor} />
        </View>

        <View style={styles.rowBody}>
          <View style={styles.rowTopLine}>
            <Text style={[styles.rowDescription, isDisabled && styles.rowTextDim]} numberOfLines={1}>
              {item.merchant || item.description}
            </Text>
            <Text
              style={[
                styles.rowAmount,
                item.kind === 'expense'
                  ? styles.amountExpense
                  : item.kind === 'income'
                    ? styles.amountIncome
                    : styles.amountFx,
                isDisabled && styles.rowTextDim,
              ]}
            >
              {item.kind === 'expense' ? '-' : item.kind === 'income' ? '+' : ''}
              {formatCurrency(Math.abs(item.amount), item.currencyCode)}
            </Text>
          </View>

          <View style={styles.rowBottomLine}>
            <Text style={[styles.rowDate, isDisabled && styles.rowTextDim]}>
              {formatDate(item.date, undefined, locale)}
            </Text>

            {canEditTarget && !isTransfer && (
              <TouchableOpacity
                style={[styles.categoryChip, styles.targetChip]}
                onPress={() => onEditTarget?.(item)}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
              >
                <Text style={[styles.categoryChipText, styles.targetChipText]} numberOfLines={1}>
                  {targetLabel}
                </Text>
                <Ionicons name="chevron-down" size={12} color={theme.colors.primary} />
              </TouchableOpacity>
            )}

            {!canEditTarget && item.suggestedCategoryName && !isDisabled && !isTransfer && (
              <View style={styles.categoryChip}>
                <Text style={styles.categoryChipText} numberOfLines={1}>
                  {item.suggestedCategoryName}
                </Text>
              </View>
            )}

            {isDisabled && (
              <View style={styles.alreadyImportedPill}>
                <Text style={styles.alreadyImportedText}>
                  {recordedIn
                    ? t('bankImport.accounts.alreadyIn', { account: recordedIn, interpolation: { escapeValue: false } })
                    : t('wiseImport.preview.alreadyImported')}
                </Text>
              </View>
            )}

            {item.skipReason && !isDisabled && !isTransfer && (
              <View style={styles.possibleMergePill}>
                <Text style={styles.possibleMergeText}>
                  {t(item.skipReason === 'card_bill_payment'
                    ? 'bankImport.skipReason.cardBillPayment'
                    : 'bankImport.skipReason.savingsMovement')}
                </Text>
              </View>
            )}

            {isTransfer && (
              <View style={styles.transferPill}>
                <Ionicons name="swap-horizontal-outline" size={12} color={theme.colors.primary} />
                <Text style={styles.transferPillText}>{t('bankImport.transfers.willBeTransfer')}</Text>
              </View>
            )}

            {hasPossibleMerge && (
              <View style={styles.possibleMergePill}>
                <Text style={styles.possibleMergeText}>
                  {t('bankImport.possibleMerge')}
                </Text>
              </View>
            )}
          </View>

          {item.kind === 'fx' && item.fxFromCurrency && item.fxToCurrency && (
            <Text style={styles.rowDate}>
              {formatCurrency(item.fxFromAmount ?? 0, item.fxFromCurrency)}
              {' → '}
              {formatCurrency(item.fxToAmount ?? 0, item.fxToCurrency)}
            </Text>
          )}

          {/* Possible-merge action row: offered only when a cross-currency match exists. */}
          {hasPossibleMerge && (
            <View style={styles.mergeActionRow}>
              <TouchableOpacity
                style={styles.mergeActionBtn}
                activeOpacity={0.7}
                onPress={() => {
                  const candidateIds: string[] = (item as any).mergeCandidateIds ?? [];
                  if (candidateIds.length === 0) return;
                  // Navigate to the merge screen with the first candidate.
                  // The import row doesn't yet have a local id, so we exclude it
                  // from commit by de-selecting it first.
                  onDeselect(item.idx);
                  router.push({
                    pathname: '/expense/merge' as any,
                    params: {
                      // bId = the existing server-side candidate; aId left blank (row not yet created)
                      bId: candidateIds[0],
                      aId: '',
                    },
                  });
                }}
              >
                <Ionicons name="git-merge-outline" size={14} color={theme.colors.primary} />
                <Text style={styles.mergeActionText}>{t('bankImport.mergeWithExisting')}</Text>
              </TouchableOpacity>
              <Text style={styles.mergeOrText}>{t('common.or', 'or')}</Text>
              <Text style={styles.importAsNewText}>{t('bankImport.importAsNew')}</Text>
            </View>
          )}

        </View>
      </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.background,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  checkbox: {
    marginRight: theme.spacing[2],
    marginTop: 2,
    flexShrink: 0,
  },
  kindIconContainer: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: theme.spacing[3],
    flexShrink: 0,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTopLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  rowDescription: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  rowTextDim: {
    color: theme.colors.textDisabled,
  },
  rowAmount: {
    ...theme.textStyles.bodyMedium,
    flexShrink: 0,
  },
  amountExpense: {
    color: theme.colors.danger,
  },
  amountIncome: {
    color: theme.colors.success,
  },
  amountFx: {
    color: theme.colors.info,
  },
  rowBottomLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginTop: theme.spacing[1],
    gap: theme.spacing[2],
    flexWrap: 'wrap' as const,
  },
  rowDate: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  categoryChip: {
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  targetChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    maxWidth: '100%' as const,
  },
  targetChipText: { flexShrink: 1 },
  categoryChipText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
  },
  alreadyImportedPill: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  alreadyImportedText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  transferPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  transferPillText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
  },
  possibleMergePill: {
    backgroundColor: theme.colors.warningLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  possibleMergeText: {
    ...theme.textStyles.caption,
    color: theme.colors.warning,
  },
  mergeActionRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginTop: theme.spacing[2],
    gap: theme.spacing[2],
    flexWrap: 'wrap' as const,
  },
  mergeActionBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 4,
  },
  mergeActionText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
    fontFamily: theme.fonts.medium,
  },
  mergeOrText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  importAsNewText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },

});
