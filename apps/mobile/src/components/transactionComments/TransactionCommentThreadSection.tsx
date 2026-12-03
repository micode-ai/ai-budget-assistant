import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { CommentEntityType } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import {
  useCommentsAvailability,
  useTransactionCommentThread,
} from '@/features/transactionComments/useTransactionComments';
import { commentEntityRef } from '@/features/transactionComments/transactionComments';
import { TransactionCommentList } from './TransactionCommentList';
import { TransactionCommentComposer } from './TransactionCommentComposer';

interface Props {
  entityType: CommentEntityType;
  item: { id: string; serverId?: string | null };
}

/**
 * The thread inline, as a section of the desktop transaction dialog (ABA-917).
 * Same list and composer as the phone screen — only the frame differs. Renders
 * nothing on a personal or encrypted account; the thread is fetched only when
 * it will be shown.
 */
export function TransactionCommentThreadSection({ entityType, item }: Props) {
  const { available, accountId } = useCommentsAvailability();
  if (!available) return null;
  return <ThreadBody accountId={accountId} entityType={entityType} entityRef={commentEntityRef(item)} />;
}

function ThreadBody({
  accountId,
  entityType,
  entityRef,
}: {
  accountId: string | null;
  entityType: CommentEntityType;
  entityRef: string;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { thread, reload, add, remove } = useTransactionCommentThread(accountId, entityType, entityRef);
  if (thread.status === 'disabled') return null;
  const count = thread.comments.length;
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>
        {count > 0 ? t('transactionComments.rowWithCount', { n: count }) : t('transactionComments.title')}
      </Text>
      <TransactionCommentList thread={thread} onRetry={reload} onDelete={remove} />
      <View style={styles.composer}>
        <TransactionCommentComposer onSend={add} disabled={thread.status === 'notSynced'} />
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.divider,
    padding: theme.spacing[4],
    marginTop: theme.spacing[4],
    gap: theme.spacing[3],
  },
  heading: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  composer: {
    marginTop: theme.spacing[1],
  },
});
