import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { MirrorPairRow } from '@budget/shared-types';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { SheetDialog } from '@/components/SheetDialog';
import { Button } from '@/components/shared/Button';
import type { MirrorTransferSheetProps } from '@/features/contextHints/useMirrorTransferHint';
import { getIntlLocale } from '@/i18n';
import { fromDateInputValue } from '@/utils/dateInput';
import { useTheme, useStyles, type Theme } from '@/theme';

const TITLE_ID = 'mirror-transfer-sheet-title';

/**
 * H8's confirm: both entries (the expense, the income) and what replaces them. "Record as a
 * transfer" runs the action; "Edit before saving" opens the transfer form prefilled.
 *
 * One component for both layouts: `SheetDialog` is a bottom sheet on a phone (owning the
 * `insets.bottom` rule, ABA-483) and a centred dialog with a raw `<div>` scrim at >= 1024 on web
 * (the desktop design language's dialog), like `CategoryMergeSheet`.
 */
export function MirrorTransferSheet({ pair, busy, onClose, onConfirm, onEdit }: MirrorTransferSheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const amount = pair ? formatCurrency(pair.amount, pair.currencyCode) : '';

  return (
    <SheetDialog visible={!!pair} onClose={onClose} dismissable={!busy} titleId={TITLE_ID}>
      {pair ? (
        <View>
          <Text nativeID={TITLE_ID} style={styles.title}>
            {t('contextHints.mirrorSheetTitle')}
          </Text>
          <Text style={styles.message}>{t('contextHints.mirrorSheetBody')}</Text>

          <EntryRow label={t('dashboard.expense')} row={pair.expense} amount={amount} styles={styles} />
          <EntryRow label={t('nav.income')} row={pair.income} amount={amount} styles={styles} />

          <View style={styles.flow}>
            <Text style={styles.flowName} numberOfLines={1}>
              {pair.expense.accountName}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={theme.colors.textSecondary} />
            <Text style={styles.flowName} numberOfLines={1}>
              {pair.income.accountName}
            </Text>
            <Text style={styles.flowAmount} numberOfLines={1}>
              {amount}
            </Text>
          </View>

          <Button
            label={t('contextHints.mirrorAction')}
            onPress={onConfirm}
            loading={busy}
            testID="mirror-transfer-confirm"
          />
          <View style={styles.actions}>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={onClose}
              disabled={busy}
              style={styles.actionButton}
            />
            <Button
              label={t('contextHints.mirrorSheetEdit')}
              variant="secondary"
              onPress={onEdit}
              disabled={busy}
              style={styles.actionButton}
            />
          </View>
        </View>
      ) : null}
    </SheetDialog>
  );
}

function EntryRow({
  label,
  row,
  amount,
  styles,
}: {
  label: string;
  row: MirrorPairRow;
  amount: string;
  styles: ReturnType<typeof createStyles>;
}) {
  const day = fromDateInputValue(row.date, new Date(2000, 0, 1, 12));
  const date = day ? formatDate(day, undefined, getIntlLocale()) : row.date;
  return (
    <View style={styles.entry}>
      <View style={styles.entryText}>
        <Text style={styles.entryLabel} numberOfLines={1}>
          {label} · {row.accountName}
        </Text>
        <Text style={styles.entryDetail} numberOfLines={1}>
          {row.description ? `${row.description} · ${date}` : date}
        </Text>
      </View>
      <Text style={styles.entryAmount}>{amount}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  message: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[4],
  },
  entry: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  entryText: {
    flex: 1,
    minWidth: 0,
  },
  entryLabel: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  entryDetail: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  entryAmount: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  flow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginVertical: theme.spacing[4],
  },
  flowName: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  flowAmount: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textSecondary,
    marginLeft: 'auto' as const,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    marginTop: theme.spacing[3],
  },
  actionButton: {
    flex: 1,
  },
});
