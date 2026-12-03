import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { CommentEntityType } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useTransactionCommentStore } from '@/stores/transactionCommentStore';
import {
  useCommentCount,
  useCommentsAvailability,
} from '@/features/transactionComments/useTransactionComments';
import { commentEntityRef } from '@/features/transactionComments/transactionComments';

interface Props {
  entityType: CommentEntityType;
  item: { id: string; serverId?: string | null };
  /** Opens the thread once on mount — a comment push lands here with `openComments=1`. */
  autoOpen?: boolean;
}

/**
 * "Comments (n)" on the phone expense/income detail screens (ABA-917). Renders
 * nothing on a personal or encrypted account. Viewers see it too — they may comment.
 */
export function TransactionCommentsRow({ entityType, item, autoOpen = false }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { accountId, available } = useCommentsAvailability();
  const entityRef = commentEntityRef(item);
  const count = useCommentCount(accountId, entityType, entityRef);
  const loadCounts = useTransactionCommentStore((s) => s.loadCounts);
  const opened = useRef(false);

  const open = () =>
    router.push({ pathname: '/transaction-comments', params: { entityType, entityRef } } as never);

  useEffect(() => {
    if (available && accountId) void loadCounts(accountId, entityType, [entityRef]);
  }, [available, accountId, entityType, entityRef, loadCounts]);

  useEffect(() => {
    if (!autoOpen || !available || opened.current) return;
    opened.current = true;
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, available]);

  if (!available) return null;

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={open}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={t('transactionComments.rowLabel', { n: count })}
    >
      <Ionicons name="chatbubbles-outline" size={20} color={theme.colors.primary} />
      <View style={styles.texts}>
        <Text style={styles.title}>
          {count > 0 ? t('transactionComments.rowWithCount', { n: count }) : t('transactionComments.title')}
        </Text>
        <Text style={styles.hint} numberOfLines={2}>
          {t('transactionComments.rowHint')}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.colors.textDisabled} />
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  texts: {
    flex: 1,
  },
  title: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
});
