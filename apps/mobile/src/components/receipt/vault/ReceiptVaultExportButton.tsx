import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import type { ReceiptVaultFilters } from '@/features/receipt/receiptVault';
import { useReceiptVaultExport } from '@/hooks/useReceiptVaultExport';

/** Export of the vault's current filters as one ZIP. Shared by the phone and desktop layouts. */
export function ReceiptVaultExportButton({ filters, disabled }: { filters: ReceiptVaultFilters; disabled?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { busy, message, run } = useReceiptVaultExport(filters);
  const off = !!disabled || busy;
  const text = message
    ? message.kind === 'truncated'
      ? t('receiptVault.exportTruncated', { count: message.count })
      : message.kind === 'skippedEncrypted'
        ? t('receiptVault.exportSkippedEncrypted', { count: message.count })
        : t(`receiptVault.export${message.kind === 'failed' ? 'Failed' : message.kind === 'none' ? 'None' : 'Encrypted'}`)
    : null;
  return (
    <View style={styles.wrap}>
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
  label: { color: theme.colors.primary, fontFamily: fontFamilies.semiBold, fontSize: 13 },
  msg: { color: theme.colors.textTertiary, fontFamily: fontFamilies.regular, fontSize: 12 },
});
