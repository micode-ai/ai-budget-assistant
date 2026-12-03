import { useLocalSearchParams } from 'expo-router';
import { TransactionCommentsScreen } from '@/components/transactionComments/TransactionCommentsScreen';

/**
 * `/transaction-comments?entityType=expense|income&entityRef=<id>` — the
 * comment thread of one transaction in a shared account (ABA-917). The header
 * is registered in `app/_layout.tsx`. `entityRef` is the server PK or the
 * clientId; the server resolves either.
 */
export default function TransactionCommentsRoute() {
  const { entityType, entityRef } = useLocalSearchParams<{ entityType?: string; entityRef?: string }>();
  return (
    <TransactionCommentsScreen
      entityType={entityType === 'income' ? 'income' : 'expense'}
      entityRef={entityRef ?? ''}
    />
  );
}
