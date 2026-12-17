import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  banks: { id: string; displayName: string }[];
  onPick: (bankId: string) => void;
}

/** The `needs_picker` branch: the parser could not tell the bank. */
export default function ImportBankPicker({ banks, onPick }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Text style={styles.pickerTitle}>{t('bankImport.pickBankTitle')}</Text>
      <Text style={styles.pickerSubtitle}>{t('bankImport.pickBankSubtitle')}</Text>
      {banks.map((b) => (
        <TouchableOpacity key={b.id} style={styles.pickerRow} activeOpacity={0.7} onPress={() => onPick(b.id)}>
          <Ionicons name="business-outline" size={20} color={theme.colors.primary} />
          <Text style={styles.rowLabel}>{b.displayName}</Text>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      ))}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  pickerTitle: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
    padding: theme.spacing[4],
  },
  pickerSubtitle: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[4],
  },
  pickerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    gap: theme.spacing[3],
  },

  rowLabel: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },
});
