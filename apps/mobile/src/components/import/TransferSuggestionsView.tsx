import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { ImportRow, OwnTransferSuggestion } from '@budget/shared-types';
import { formatCurrency, formatDate } from '@budget/shared-utils';
import { useStyles, useTheme, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';

export interface TransferSuggestionsProps {
  suggestions: OwnTransferSuggestion[];
  /** Preview rows by `idx`, to show the statement side of each pair. */
  rowsByIdx: ReadonlyMap<number, ImportRow>;
  /** Row idxs that will be committed as transfers (accepted AND still selected). */
  acceptedRowIdxs: ReadonlySet<number>;
  onSetAccepted: (rowIdx: number, accepted: boolean) => void;
  locale: string;
}

/**
 * Own-account transfer suggestions in the import preview (ABA-902), phone
 * layout. Rendered above the row list; the desktop page is
 * `desktop/TransferSuggestionsDesktop.tsx`, picked by
 * `TransferSuggestionsSection.web.tsx`.
 */
export function TransferSuggestionsView({
  suggestions,
  rowsByIdx,
  acceptedRowIdxs,
  onSetAccepted,
  locale,
}: TransferSuggestionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createTransferSuggestionStyles);
  if (suggestions.length === 0) return null;

  return (
    <View style={styles.section} testID="import-transfer-suggestions">
      <View style={styles.header}>
        <Ionicons name="swap-horizontal-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.title}>{t('bankImport.transfers.title')}</Text>
      </View>
      <Text style={styles.hint}>{t('bankImport.transfers.hint')}</Text>
      {suggestions.map((s) => (
        <TransferSuggestionCard
          key={s.rowIdx}
          suggestion={s}
          row={rowsByIdx.get(s.rowIdx)}
          accepted={acceptedRowIdxs.has(s.rowIdx)}
          onSetAccepted={onSetAccepted}
          locale={locale}
        />
      ))}
    </View>
  );
}

export function TransferSuggestionCard({
  suggestion: s,
  row,
  accepted,
  onSetAccepted,
  locale,
  desktop = false,
}: {
  suggestion: OwnTransferSuggestion;
  row: ImportRow | undefined;
  accepted: boolean;
  onSetAccepted: (rowIdx: number, accepted: boolean) => void;
  locale: string;
  desktop?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createTransferSuggestionStyles);
  const account = s.counterpart.accountName;
  const otherSide =
    s.direction === 'out'
      ? t('bankImport.transfers.toAccount', { account })
      : t('bankImport.transfers.fromAccount', { account });
  const statementText = row ? row.merchant || row.description : '—';

  const thisSide = (
    <View style={desktop ? styles.sideDesktop : undefined}>
      <Text style={styles.sideLabel}>{t('bankImport.transfers.thisStatement')}</Text>
      <Text style={styles.sideText} numberOfLines={1}>
        {statementText}
      </Text>
      <Text style={styles.sideMeta}>{formatDate(row?.date ?? s.counterpart.date, undefined, locale)}</Text>
    </View>
  );
  const counterpartSide = (
    <View style={desktop ? styles.sideDesktop : undefined}>
      <Text style={styles.sideLabel}>{otherSide}</Text>
      <Text style={styles.sideText} numberOfLines={1}>
        {s.counterpart.description || '—'}
      </Text>
      <Text style={styles.sideMeta}>{formatDate(s.counterpart.date, undefined, locale)}</Text>
    </View>
  );

  return (
    <View style={[styles.card, accepted && styles.cardAccepted, desktop && styles.cardDesktop]}>
      <View style={styles.cardTop}>
        <Text style={styles.amount}>{formatCurrency(Math.abs(s.amount), s.currencyCode)}</Text>
        <View style={[styles.confidencePill, s.confidence === 'high' ? styles.pillHigh : styles.pillMedium]}>
          <Text style={s.confidence === 'high' ? styles.pillHighText : styles.pillMediumText}>
            {s.confidence === 'high'
              ? t('bankImport.transfers.confidenceHigh')
              : t('bankImport.transfers.confidenceMedium')}
          </Text>
        </View>
      </View>

      {desktop ? (
        <View style={styles.sidesDesktop}>
          {thisSide}
          <Ionicons
            name={s.direction === 'out' ? 'arrow-forward' : 'arrow-back'}
            size={18}
            color={theme.colors.textTertiary}
          />
          {counterpartSide}
        </View>
      ) : (
        <View style={styles.sides}>
          {thisSide}
          <Ionicons
            name={s.direction === 'out' ? 'arrow-down' : 'arrow-up'}
            size={16}
            color={theme.colors.textTertiary}
            style={styles.arrow}
          />
          {counterpartSide}
        </View>
      )}

      <View style={styles.actions}>
        <Button
          label={t('bankImport.transfers.accept')}
          size="sm"
          icon={accepted ? 'checkmark' : undefined}
          variant={accepted ? 'primary' : 'secondary'}
          onPress={() => onSetAccepted(s.rowIdx, true)}
          accessibilityLabel={`${t('bankImport.transfers.accept')}: ${statementText}`}
          testID={`transfer-accept-${s.rowIdx}`}
        />
        <Button
          label={t('bankImport.transfers.ignore')}
          size="sm"
          variant={accepted ? 'ghost' : 'secondary'}
          onPress={() => onSetAccepted(s.rowIdx, false)}
          accessibilityLabel={`${t('bankImport.transfers.ignore')}: ${statementText}`}
          testID={`transfer-ignore-${s.rowIdx}`}
        />
        {accepted ? (
          <Text style={styles.willBeTransfer}>{t('bankImport.transfers.willBeTransfer')}</Text>
        ) : null}
      </View>
    </View>
  );
}

export const createTransferSuggestionStyles = (theme: Theme) => ({
  section: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    paddingBottom: theme.spacing[2],
    gap: theme.spacing[2],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[3],
    gap: theme.spacing[2],
  },
  cardAccepted: {
    borderColor: theme.colors.primary,
  },
  cardDesktop: {
    padding: theme.spacing[4],
  },
  cardTop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  amount: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  confidencePill: {
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  pillHigh: {
    backgroundColor: theme.colors.successLight,
  },
  pillMedium: {
    backgroundColor: theme.colors.warningLight,
  },
  pillHighText: {
    ...theme.textStyles.caption,
    color: theme.colors.success,
  },
  pillMediumText: {
    ...theme.textStyles.caption,
    color: theme.colors.warning,
  },
  sides: {
    gap: theme.spacing[1],
  },
  sidesDesktop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[4],
  },
  sideDesktop: {
    flex: 1,
    minWidth: 0,
  },
  arrow: {
    marginLeft: theme.spacing[1],
  },
  sideLabel: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  sideText: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
  sideMeta: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
  },
  actions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  willBeTransfer: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
  },
});
