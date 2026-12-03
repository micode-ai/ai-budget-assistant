import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { CommentEntityType } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { useCommentCount } from '@/features/transactionComments/useTransactionComments';
import { commentEntityRef } from '@/features/transactionComments/transactionComments';

interface Props {
  entityType: CommentEntityType;
  item: { id: string; serverId?: string | null };
}

/**
 * A small speech-bubble count on a transaction row (ABA-917). Reads only the
 * store — the list screen loads every visible row's count in one call
 * (`useCommentCounts`) — and renders nothing at zero, so it costs a personal
 * account nothing.
 */
export function CommentCountBadge({ entityType, item }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const count = useCommentCount(accountId, entityType, commentEntityRef(item));
  if (count <= 0) return null;
  return (
    <View style={styles.badge} accessibilityLabel={t('transactionComments.rowLabel', { n: count })}>
      <Ionicons name="chatbubble-outline" size={12} color={theme.colors.textSecondary} />
      <Text style={styles.text}>{count}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  badge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 3,
    alignSelf: 'flex-start' as const,
  },
  text: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
  },
});
