import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import type { AccountShare } from '@/features/import/accountSplit';

interface Props {
  shares: readonly AccountShare[];
  currentAccountId: string | undefined;
  currentName: string;
  onKeepAllHere: () => void;
}

/** Shown while rows go to more than the current account: nothing lands in a shared account unseen. */
export default function ImportAccountsCard({ shares, currentAccountId, currentName, onKeepAllHere }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  if (!shares.some((s) => s.accountId !== currentAccountId)) return null;
  return (
    <View style={styles.card} testID="import-accounts-card">
      <Text style={styles.title}>{t('bankImport.accounts.splitTitle')}</Text>
      <Text style={styles.split}>{shares.map((s) => `${s.name}: ${s.rows.length}`).join(' · ')}</Text>
      <Text style={styles.hint}>{t('bankImport.accounts.splitHint')}</Text>
      <Button
        label={t('bankImport.accounts.keepAllHere', { account: currentName, interpolation: { escapeValue: false } })}
        size="sm"
        variant="secondary"
        onPress={onKeepAllHere}
        style={styles.action}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[1],
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  title: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  split: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  action: { alignSelf: 'flex-start' as const, marginTop: theme.spacing[1] },
});
