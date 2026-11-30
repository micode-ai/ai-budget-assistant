import { View, TextInput, TouchableOpacity, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import {
  EMPTY_VAULT_FILTERS,
  hasActiveFilters,
  type ReceiptVaultFilters as Filters,
} from '@/features/receipt/receiptVault';

/** Merchant / date range / amount range inputs, shared by the phone and desktop layouts. */
export function ReceiptVaultFilters({
  filters,
  onChange,
  compact,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const field = (key: keyof Filters, placeholder: string, opts: { numeric?: boolean; flex?: number } = {}) => (
    <TextInput
      style={[styles.input, { flex: opts.flex ?? 1 }]}
      value={filters[key]}
      onChangeText={(v) => set({ [key]: v } as Partial<Filters>)}
      placeholder={placeholder}
      placeholderTextColor={theme.colors.textTertiary}
      keyboardType={opts.numeric ? 'decimal-pad' : 'default'}
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={placeholder}
    />
  );
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>{field('search', t('receiptVault.searchPlaceholder'), { flex: 2 })}</View>
      <View style={[styles.row, compact && styles.rowCompact]}>
        {field('startDate', t('receiptVault.dateFrom'))}
        {field('endDate', t('receiptVault.dateTo'))}
        {field('minAmount', t('receiptVault.amountMin'), { numeric: true })}
        {field('maxAmount', t('receiptVault.amountMax'), { numeric: true })}
      </View>
      {hasActiveFilters(filters) && (
        <TouchableOpacity onPress={() => onChange(EMPTY_VAULT_FILTERS)} accessibilityRole="button">
          <Text style={styles.clear}>{t('receiptVault.clearFilters')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: { gap: theme.spacing[2], paddingHorizontal: theme.spacing[4], paddingVertical: theme.spacing[3] },
  row: { flexDirection: 'row' as const, gap: theme.spacing[2] },
  rowCompact: { flexWrap: 'wrap' as const },
  input: {
    minWidth: 80,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: 8,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    color: theme.colors.textPrimary,
    fontSize: 14,
  },
  clear: { color: theme.colors.primary, fontSize: 13, fontWeight: '600' as const },
});
