import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { TransactionComment } from '@budget/shared-types';
import { formatDate } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';
import { useAuthStore } from '@/stores/authStore';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import type { ThreadState } from '@/stores/transactionCommentStore';
import { commentTime } from '@/features/transactionComments/transactionComments';

interface Props {
  thread: ThreadState;
  onRetry: () => void;
  onDelete: (commentId: string) => Promise<boolean>;
}

/**
 * The comments of one transaction, oldest first (ABA-917). Layout only — it
 * renders plain Views, so it sits inside the phone screen's ScrollView and the
 * desktop dialog's ScrollView alike.
 */
export function TransactionCommentList({ thread, onRetry, onDelete }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const myUserId = useAuthStore((s) => s.user?.id);

  if (thread.comments.length === 0) {
    if (thread.status === 'idle' || thread.status === 'loading') {
      return (
        <View style={styles.skeletons} accessibilityLabel={t('common.loading')}>
          <Skeleton height={14} width="40%" />
          <Skeleton height={14} />
          <Skeleton height={14} width="30%" style={styles.skeletonGap} />
          <Skeleton height={14} width="80%" />
        </View>
      );
    }
    if (thread.status === 'error') {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          title={t('transactionComments.loadFailed')}
          action={{ label: t('transactionComments.retry'), onPress: onRetry }}
          style={styles.empty}
        />
      );
    }
    if (thread.status === 'notSynced') {
      return (
        <EmptyState
          icon="sync-outline"
          title={t('transactionComments.notSyncedTitle')}
          body={t('transactionComments.notSynced')}
          style={styles.empty}
        />
      );
    }
    if (thread.status === 'disabled') {
      return (
        <EmptyState
          icon="lock-closed-outline"
          title={t('transactionComments.disabled')}
          style={styles.empty}
        />
      );
    }
    return (
      <EmptyState
        icon="chatbubbles-outline"
        title={t('transactionComments.empty')}
        body={t('transactionComments.emptyBody')}
        style={styles.empty}
      />
    );
  }

  return (
    <View style={styles.list}>
      {thread.comments.map((c) => (
        <CommentItem
          key={c.id}
          comment={c}
          mine={!!myUserId && c.authorUserId === myUserId}
          onDelete={onDelete}
        />
      ))}
    </View>
  );
}

function CommentItem({
  comment,
  mine,
  onDelete,
}: {
  comment: TransactionComment;
  mine: boolean;
  onDelete: (commentId: string) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const author = mine
    ? t('transactionComments.you')
    : comment.authorName || t('transactionComments.unknownAuthor');

  const confirmDelete = () => {
    showAlert(t('transactionComments.deleteTitle'), t('transactionComments.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          const ok = await onDelete(comment.id);
          if (!ok) showAlert(t('common.error'), t('transactionComments.deleteFailed'));
        },
      },
    ]);
  };

  return (
    <View style={[styles.item, mine && styles.itemMine]}>
      <View style={styles.itemHeader}>
        <Text style={styles.author} numberOfLines={1}>
          {author}
        </Text>
        <Text style={styles.time}>{useCommentTimeLabel(comment.createdAt)}</Text>
        {mine && (
          <Pressable
            onPress={confirmDelete}
            accessibilityRole="button"
            accessibilityLabel={t('transactionComments.delete')}
            hitSlop={8}
            style={styles.deleteButton}
          >
            <Ionicons name="trash-outline" size={16} color={theme.colors.textTertiary} />
          </Pressable>
        )}
      </View>
      <Text style={styles.body} selectable>
        {comment.body}
      </Text>
    </View>
  );
}

/** "Just now" / "5 min ago" / "3 h ago" / a date — see `commentTime`. */
function useCommentTimeLabel(createdAt: string): string {
  const { t } = useTranslation();
  const bucket = commentTime(createdAt);
  switch (bucket.kind) {
    case 'justNow':
      return t('transactionComments.justNow');
    case 'minutes':
      return t('transactionComments.minutesAgo', { n: bucket.n });
    case 'hours':
      return t('transactionComments.hoursAgo', { n: bucket.n });
    default:
      return formatDate(createdAt, undefined, getIntlLocale());
  }
}

const createStyles = (theme: Theme) => ({
  list: {
    gap: theme.spacing[2],
  },
  skeletons: {
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
  },
  skeletonGap: {
    marginTop: theme.spacing[3],
  },
  empty: {
    paddingVertical: theme.spacing[6],
  },
  item: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
  },
  itemMine: {
    backgroundColor: theme.colors.primaryLight || theme.colors.surfaceSecondary,
  },
  itemHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[1],
  },
  author: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  time: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    flex: 1,
  },
  deleteButton: {
    padding: theme.spacing[1],
  },
  body: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
});
