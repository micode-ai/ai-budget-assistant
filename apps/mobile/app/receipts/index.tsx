import { SafeAreaView } from 'react-native-safe-area-context';
import { PrivacyBoundary } from '@/components/PrivacyBoundary';
import { ReceiptVaultView } from '@/components/receipt/vault/ReceiptVaultView';
import { useTheme } from '@/theme';

export default function ReceiptsScreen() {
  const theme = useTheme();
  return (
    <PrivacyBoundary>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
        <ReceiptVaultView />
      </SafeAreaView>
    </PrivacyBoundary>
  );
}
