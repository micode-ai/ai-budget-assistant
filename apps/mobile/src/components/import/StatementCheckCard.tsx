import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { useImportStore } from '@/stores/importStore';
import { openStatementLeftovers } from '@/features/import/openStatementLeftovers';

/**
 * On the post-import report, phone and desktop: how many entries were ticked and a way to the
 * ones the statement did not confirm. Renders nothing unless this session's import ticked.
 */
export default function StatementCheckCard() {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const check = useImportStore((s) => s.statementCheck);
  if (!check) return null;
  return (
    <View style={styles.card}>
      {check.checked > 0 && (
        <Text style={styles.title}>{t('bankImport.checked.done', { count: check.checked })}</Text>
      )}
      <Button
        label={t('bankImport.checked.showUnchecked')}
        variant="secondary"
        onPress={() => openStatementLeftovers(check.range)}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: 16,
    gap: 10,
  },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
});
