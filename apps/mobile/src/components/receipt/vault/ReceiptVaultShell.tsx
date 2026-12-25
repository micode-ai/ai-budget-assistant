import type { ReactNode } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VaultMode } from '@/features/receipt/receiptVault';
import type { useVaultScreen } from '@/hooks/useVaultScreen';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { IncomeVaultList } from './IncomeVaultList';

const TABS: Array<{ mode: VaultMode; label: string }> = [
  { mode: 'expenses', label: 'receiptVault.modeExpenses' },
  { mode: 'income', label: 'receiptVault.modeIncome' },
];

/** The Expenses / Income switch above either list, shared by the phone and desktop layouts. */
export function ReceiptVaultShell({
  screen,
  desktop,
  receipts,
}: {
  screen: ReturnType<typeof useVaultScreen>;
  desktop?: boolean;
  receipts: ReactNode;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.root}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(({ mode, label }) => {
          const active = screen.mode === mode;
          return (
            <TouchableOpacity
              key={mode}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => screen.setMode(mode)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t(label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {screen.mode === 'income' ? (
        <IncomeVaultList
          vault={screen.income}
          filters={screen.receipts.filters}
          onChange={screen.receipts.setFilters}
          desktop={desktop}
        />
      ) : (
        receipts
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: { flex: 1 },
  tabs: { flexDirection: 'row' as const, gap: theme.spacing[2], paddingHorizontal: theme.spacing[4], paddingTop: theme.spacing[3] },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    backgroundColor: theme.colors.surfaceSecondary,
    borderColor: theme.colors.borderLight,
  },
  tabActive: { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
  tabText: { color: theme.colors.textTertiary, fontFamily: fontFamilies.semiBold, fontSize: 14 },
  tabTextActive: { color: theme.colors.primary },
});
