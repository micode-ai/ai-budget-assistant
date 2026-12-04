import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { PLAN_SECTION_ACTIONS } from '@/features/plan/planSections';
import { useTheme, useStyles, type Theme } from '@/theme';

/** One line to the month close-out; emphasised in the last days of the financial month. */
export function CloseOutRow({ emphasised }: { emphasised: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <TouchableOpacity
      style={[styles.row, emphasised && styles.rowNow]}
      onPress={() => router.push(PLAN_SECTION_ACTIONS['close-out'].seeAll)}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <Ionicons
        name={emphasised ? 'alarm-outline' : 'checkbox-outline'}
        size={18}
        color={emphasised ? theme.colors.warning : theme.colors.textSecondary}
      />
      <Text style={[styles.text, emphasised && styles.textNow]}>
        {emphasised ? t('plan.closeOut.now') : t('plan.closeOut.body')}
      </Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[1],
  },
  rowNow: {
    backgroundColor: theme.colors.warningLight,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  text: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flexShrink: 1 },
  textNow: { ...theme.textStyles.bodySmMedium, color: theme.colors.warning },
});
