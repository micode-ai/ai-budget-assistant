import React, { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CommentEntityType } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { useAccountStore } from '@/stores/accountStore';
import { useTransactionCommentThread } from '@/features/transactionComments/useTransactionComments';
import { TransactionCommentList } from './TransactionCommentList';
import { TransactionCommentComposer } from './TransactionCommentComposer';

interface Props {
  entityType: CommentEntityType;
  entityRef: string;
}

/**
 * The phone thread screen (ABA-917), hosted by `app/transaction-comments.tsx`
 * (which owns the nav header). The list scrolls; the composer stays pinned
 * above the keyboard.
 */
export function TransactionCommentsScreen({ entityType, entityRef }: Props) {
  const styles = useStyles(createStyles);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const { thread, reload, add, remove } = useTransactionCommentThread(accountId, entityType, entityRef);
  const scrollRef = useRef<ScrollView>(null);
  const count = thread.comments.length;

  // Land on the newest comment when the thread loads or grows.
  useEffect(() => {
    if (count > 0) scrollRef.current?.scrollToEnd({ animated: false });
  }, [count]);

  const blocked = thread.status === 'disabled' || thread.status === 'notSynced';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.container}>
        <ScrollView
          ref={scrollRef}
          style={styles.container}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        >
          <TransactionCommentList thread={thread} onRetry={reload} onDelete={remove} />
        </ScrollView>
        <View style={styles.composer}>
          <TransactionCommentComposer onSend={add} disabled={blocked} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    padding: theme.spacing[4],
  },
  composer: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    paddingBottom: theme.spacing[3],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.surface,
  },
});
