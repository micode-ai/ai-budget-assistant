import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { UserSubscription } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import type { OverlapGroup } from '@/features/subscriptions/overlapGroups';

interface Props {
  group: OverlapGroup;
  canEdit: boolean;
  onDismiss: () => void;
  onCancel: (sub: UserSubscription) => void;
}

export function OverlapCard({ group, canEdit, onDismiss, onCancel }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const total =
    group.monthlyTotal != null && group.currencyCode
      ? formatCurrency(group.monthlyTotal, group.currencyCode as any)
      : null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="copy-outline" size={20} color={theme.colors.warning} />
        <Text style={styles.title}>
          {t(`subscriptionManager.overlap.title.${group.category}`, { count: group.members.length })}
        </Text>
        <TouchableOpacity hitSlop={10} onPress={onDismiss} accessibilityLabel={t('subscriptionManager.overlap.dismiss')}>
          <Ionicons name="close" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      </View>
      {total && <Text style={styles.body}>{t('subscriptionManager.overlap.total', { total })}</Text>}
      <Text style={styles.hint}>{t('subscriptionManager.overlap.hint')}</Text>
      {canEdit &&
        group.members.map((m) => (
          <TouchableOpacity key={m.id} style={styles.row} onPress={() => onCancel(m)}>
            <Text style={styles.rowName}>{m.name}</Text>
            <Text style={styles.rowAction}>{t('subscriptionManager.overlap.cancelOne')}</Text>
          </TouchableOpacity>
        ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.warning,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    gap: theme.spacing[2],
  },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  title: { ...theme.textStyles.body, flex: 1, color: theme.colors.textPrimary, fontFamily: fontFamilies.semiBold },
  body: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[2],
  },
  rowName: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  rowAction: { ...theme.textStyles.bodySm, color: theme.colors.primary, fontFamily: fontFamilies.semiBold },
});
