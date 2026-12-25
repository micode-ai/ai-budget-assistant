import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { ChatPendingAction, ConfirmActionOverrides, CreateExpensesItem } from '@budget/shared-types';
import { fontFamilies } from '@/theme/typography';
import { formatActionDate } from '@/utils/actionDate';

const ACTION_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  create_expense: 'receipt-outline',
  create_expenses: 'albums-outline',
  create_income: 'cash-outline',
  create_budget: 'pie-chart-outline',
  create_category: 'folder-outline',
  undo_last_action: 'arrow-undo-outline',
};

interface ActionConfirmationCardProps {
  pendingAction: ChatPendingAction;
  onConfirm: (actionId: string, overrides?: ConfirmActionOverrides) => void;
  onReject: (actionId: string) => void;
  isConfirming: boolean;
  /** Additive, default `false` (design's §5a rule 1). See the button-row and
   *  `detailValue` styles below for what it changes. */
  desktop?: boolean;
}

export function ActionConfirmationCard({
  pendingAction,
  onConfirm,
  onReject,
  isConfirming,
  desktop = false,
}: ActionConfirmationCardProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const isBatch = pendingAction.actionType === 'create_expenses';
  const batchItems: CreateExpensesItem[] = isBatch && Array.isArray((pendingAction.data as { items?: unknown }).items)
    ? ((pendingAction.data as { items: CreateExpensesItem[] }).items)
    : [];
  // Batch card state: which rows are ticked and any edited amounts (text, parsed on confirm).
  const [unticked, setUnticked] = useState<Set<number>>(new Set());
  const [amountEdits, setAmountEdits] = useState<Record<number, string>>({});
  const selectedCount = batchItems.length - unticked.size;

  const confirmBatch = () => {
    const amountOverrides: Record<string, number> = {};
    for (const [i, text] of Object.entries(amountEdits)) {
      const n = Number(text.replace(',', '.'));
      if (Number.isFinite(n) && n > 0 && n !== batchItems[Number(i)]?.amount) amountOverrides[i] = n;
    }
    onConfirm(pendingAction.id, { skipIndexes: [...unticked], amountOverrides });
  };

  const icon = ACTION_ICONS[pendingAction.actionType] || 'create-outline';
  const data = pendingAction.data as Record<string, unknown>;
  const dateText = formatActionDate(data.date || data.startDate, i18n.language);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Ionicons name={icon} size={20} color={theme.colors.primary} />
        </View>
        <Text style={styles.title}>{t('chat.confirmTitle')}</Text>
      </View>

      {isBatch ? (
        <View>
          {batchItems.map((it, i) => {
            const on = !unticked.has(i);
            return (
              <View key={i} style={styles.detailRow}>
                <TouchableOpacity
                  onPress={() => setUnticked((prev) => {
                    const next = new Set(prev);
                    if (next.has(i)) next.delete(i); else next.add(i);
                    return next;
                  })}
                  disabled={isConfirming}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                >
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={theme.colors.primary} />
                  <Text style={[styles.detailValue, { marginLeft: 8, flex: 1, opacity: on ? 1 : 0.5 }]} numberOfLines={1}>
                    {it.description}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  value={amountEdits[i] ?? String(it.amount)}
                  onChangeText={(v) => setAmountEdits((prev) => ({ ...prev, [i]: v }))}
                  editable={on && !isConfirming}
                  keyboardType="decimal-pad"
                  style={[styles.detailValue, desktop && styles.detailValueDesktop, { minWidth: 64, textAlign: 'right', opacity: on ? 1 : 0.5 }]}
                />
                <Text style={[styles.detailValue, { marginLeft: 4 }]}>{it.currencyCode}</Text>
              </View>
            );
          })}
          <Text style={styles.summary}>{t('chat.batchSelected', { count: selectedCount, total: batchItems.length })}</Text>
        </View>
      ) : (
        <Text style={styles.summary}>{pendingAction.displaySummary}</Text>
      )}

      {!isBatch && 'amount' in data && data.amount != null ? (
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('chat.amount')}:</Text>
          <Text style={[styles.detailValue, desktop && styles.detailValueDesktop]}>
            {Number(data.amount).toFixed(2)} {String(data.currencyCode || '')}
          </Text>
        </View>
      ) : null}
      {!isBatch && 'categoryName' in data && data.categoryName ? (
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('chat.category')}:</Text>
          <Text style={[styles.detailValue, desktop && styles.detailValueDesktop]}>{String(data.categoryName)}</Text>
        </View>
      ) : null}
      {!isBatch && dateText ? (
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('chat.date')}:</Text>
          <Text style={[styles.detailValue, desktop && styles.detailValueDesktop]}>{dateText}</Text>
        </View>
      ) : null}
      {'period' in data && data.period ? (
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('chat.period')}:</Text>
          <Text style={[styles.detailValue, desktop && styles.detailValueDesktop]}>{String(data.period)}</Text>
        </View>
      ) : null}

      <View style={[styles.buttonRow, desktop && styles.buttonRowDesktop]}>
        <TouchableOpacity
          style={[styles.rejectButton, desktop && styles.buttonDesktop]}
          onPress={() => onReject(pendingAction.id)}
          disabled={isConfirming}
        >
          <Text style={styles.rejectButtonText}>{t('chat.rejectAction')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.confirmButton,
            desktop && styles.buttonDesktop,
            isConfirming && styles.buttonDisabled,
          ]}
          onPress={() => (isBatch ? confirmBatch() : onConfirm(pendingAction.id))}
          disabled={isConfirming || (isBatch && selectedCount === 0)}
        >
          {isConfirming ? (
            <ActivityIndicator size="small" color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.confirmButtonText}>{t('chat.confirmAction')}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    marginTop: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[2],
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    marginRight: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.semiBold,
  },
  summary: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  detailRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[1],
  },
  detailLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  detailValue: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  // Design's "The action cards" — Q5, point 2: money that lines up in a
  // column carries `tabular-nums`. Gated behind `desktop` so the phone's
  // rendering is untouched (it does not have this today, on either
  // platform — see the design's Findings section for why the phone should
  // get it too, separately, not folded into this branch).
  detailValueDesktop: {
    fontVariant: ['tabular-nums' as const],
  },
  buttonRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[3],
  },
  // Design's "The action cards" — Q5, point 1: at the ~664px card width two
  // `flex: 1` bars would be ~326px each, 40% wider than the same pair in
  // this app's widest dialog (`SheetDialog`'s 480px panel, ~230px). Behind
  // `desktop` the row becomes right-aligned, natural-width buttons —
  // Reject before Confirm (already the DOM order), matching
  // `ExpenseDialog`'s footer.
  buttonRowDesktop: {
    justifyContent: 'flex-end' as const,
  },
  buttonDesktop: {
    flex: 0,
    paddingHorizontal: theme.spacing[6],
  },
  confirmButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[2.5],
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  confirmButtonText: {
    ...theme.textStyles.bodySmMedium,
    // ABA-513: this button's fill is `theme.colors.primary`, i.e. the accent
    // — a literal white measured ~1.9:1 against an amber accent (#EAB308) and
    // fails 3:1 against most of the 13 preset accents, not just that one.
    // `textInverse` is the accent's own derived on-colour (`deriveAccent.ts`
    // picks it by luminance per accent), the same ABA-450 rule that a header
    // action painted `primary` must use `textInverse`, not a fixed color.
    color: theme.colors.textInverse,
  },
  // Not accent-filled (`backgroundColor: 'transparent'` on the card's own
  // `surface`), so `rejectButtonText`'s `textSecondary` never had the confirm
  // button's problem — checked, not assumed, left unchanged.
  rejectButton: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[2.5],
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  rejectButtonText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
