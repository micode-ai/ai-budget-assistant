import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { TransferSuggestionCard, type TransferSuggestionsProps } from '../TransferSuggestionsView';

/**
 * Own-account transfer suggestions (ABA-902) at >=1024px web: a centred,
 * width-capped block whose cards lay the two sides of each pair out left to
 * right (this statement -> the other account) instead of stacked, two cards
 * per row on a wide window. Same card and toggles as the phone; only the
 * layout differs.
 */
export function TransferSuggestionsDesktop({
  suggestions,
  rowsByIdx,
  acceptedRowIdxs,
  onSetAccepted,
  locale,
}: TransferSuggestionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  if (suggestions.length === 0) return null;

  return (
    <View style={styles.section} testID="import-transfer-suggestions-desktop">
      <View style={styles.header}>
        <Ionicons name="swap-horizontal-outline" size={20} color={theme.colors.primary} />
        <Text style={styles.title}>{t('bankImport.transfers.title')}</Text>
        <Text style={styles.count}>{suggestions.length}</Text>
      </View>
      <Text style={styles.hint}>{t('bankImport.transfers.hint')}</Text>
      <View style={styles.grid}>
        {suggestions.map((s) => (
          <View key={s.rowIdx} style={styles.cell}>
            <TransferSuggestionCard
              suggestion={s}
              row={rowsByIdx.get(s.rowIdx)}
              accepted={acceptedRowIdxs.has(s.rowIdx)}
              onSetAccepted={onSetAccepted}
              locale={locale}
              desktop
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    width: '100%' as const,
    maxWidth: 1200,
    alignSelf: 'center' as const,
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[3],
    gap: theme.spacing[2],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
  },
  count: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    maxWidth: 760,
  },
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[3],
    marginTop: theme.spacing[1],
  },
  cell: {
    flexGrow: 1,
    flexBasis: 480,
    minWidth: 0,
  },
});
