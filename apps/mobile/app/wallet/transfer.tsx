import { TouchableOpacity } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { TransferCreateView } from '@/components/wallet/TransferCreateView';
import { parseTransferPrefill } from '@/features/wallet/transferPrefill';

export default function TransferScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  // Optional prefill (H8 "Edit before saving"); a plain visit carries none and the form is unchanged.
  const params = useLocalSearchParams<{
    fromAccountId?: string;
    toAccountId?: string;
    amount?: string;
    currencyCode?: string;
    date?: string;
    mirrorExpenseId?: string;
    mirrorIncomeId?: string;
  }>();
  const prefill = useMemo(
    () => parseTransferPrefill(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.fromAccountId, params.toAccountId, params.amount, params.currencyCode, params.date, params.mirrorExpenseId, params.mirrorIncomeId],
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/wallet/transfers')}
              accessibilityLabel={t('transfer.allTransfers')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ paddingHorizontal: 12 }}
            >
              <Ionicons name="time-outline" size={24} color={theme.colors.textInverse} />
            </TouchableOpacity>
          ),
        }}
      />
      <TransferCreateView onSaved={() => router.back()} prefill={prefill} />
    </>
  );
}
