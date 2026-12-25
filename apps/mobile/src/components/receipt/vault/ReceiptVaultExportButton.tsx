import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import type { ReceiptVaultFilters, VaultMode } from '@/features/receipt/receiptVault';
import { useReceiptVaultExport } from '@/hooks/useReceiptVaultExport';

/** Export of the vault's current filters as one ZIP. Shared by the phone and desktop layouts. */
export function ReceiptVaultExportButton({
  filters,
  disabled,
  mode = 'expenses',
  includeIncome = false,
  onToggleIncome,
}: {
  filters: ReceiptVaultFilters;
  disabled?: boolean;
  mode?: VaultMode;
  includeIncome?: boolean;
  /** Receipts tab only: offers to pack the income files into the same archive. */
  onToggleIncome?: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { busy, message, run } = useReceiptVaultExport(filters, mode, includeIncome);
  const income = mode === 'income';
  const off = !!disabled || busy;
  const messageKey = () => {
    if (!message) return '';
    if (message.kind === 'incomeTruncated') return 'receiptVault.incomeExportTruncated';
    const name = { failed: 'Failed', none: 'None', encrypted: 'Encrypted', truncated: 'Truncated', skippedEncrypted: 'SkippedEncrypted' }[
      message.kind
    ];
    // "Failed" says nothing about receipts or income worth a second string.
    return `receiptVault.${income && message.kind !== 'failed' ? 'incomeExport' : 'export'}${name}`;
  };
  const text = message ? t(messageKey(), { count: 'count' in message ? message.count : 0 }) : null;
  return (
    <View style={styles.wrap}>
      {onToggleIncome ? (
        <TouchableOpacity
          style={styles.toggle}
          onPress={() => onToggleIncome(!includeIncome)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: includeIncome }}
        >
          <Ionicons name={includeIncome ? 'checkbox' : 'square-outline'} size={18} color={styles.label.color} />
          <Text style={styles.toggleText}>{t('receiptVault.includeIncome')}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity
        style={[styles.btn, off && styles.btnOff]}
        onPress={run}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={t('receiptVault.exportButton')}
      >
        {busy ? <ActivityIndicator size="small" color={styles.label.color} /> : null}
        <Text style={styles.label}>{busy ? t('receiptVault.exportBusy') : t('receiptVault.exportButton')}</Text>
      </TouchableOpacity>
      {text ? <Text style={styles.msg}>{text}</Text> : null}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: { paddingHorizontal: theme.spacing[4], paddingBottom: theme.spacing[2], gap: 4, alignItems: 'flex-start' as const },
  btn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  btnOff: { opacity: 0.5 },
  toggle: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, paddingVertical: 4 },
  toggleText: { color: theme.colors.textSecondary, fontFamily: fontFamilies.regular, fontSize: 13, flexShrink: 1 },
  label: { color: theme.colors.primary, fontFamily: fontFamilies.semiBold, fontSize: 13 },
  msg: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12 },
});
