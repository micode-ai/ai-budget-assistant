import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { UtilityBillDetails } from '@budget/shared-types';
import { formatDay } from '@/features/utilities/billDates';
import { useTheme, useStyles, type Theme } from '@/theme';

/** What a read bill consists of: the seller's terms and every printed charge, folded by default. */
export function BillBreakdown({ bill, currencyCode }: { bill: UtilityBillDetails; currencyCode: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState(false);
  const terms = [
    bill.tariff && t('utilities.bill.tariff', { name: bill.tariff }),
    bill.contractEnd && t('utilities.bill.contractEnd', { date: formatDay(bill.contractEnd) }),
    bill.estimated && t('utilities.bill.estimated'),
  ].filter(Boolean);
  if (terms.length === 0 && bill.charges.length === 0) return null;

  return (
    <View style={styles.block}>
      {terms.length > 0 && <Text style={styles.note}>{terms.join(' · ')}</Text>}
      {bill.charges.length > 0 && (
        <Pressable
          style={styles.toggle}
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Text style={styles.toggleText}>{t('utilities.bill.charges')}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.primary} />
        </Pressable>
      )}
      {open &&
        bill.charges.map((c, i) => (
          <View key={`${c.name}-${i}`} style={styles.row}>
            <Text style={styles.name}>{c.name}</Text>
            <Text style={styles.amount}>
              {c.gross === null ? '—' : formatCurrency(c.gross, bill.currencyCode ?? currencyCode)}
            </Text>
          </View>
        ))}
      {open && !bill.chargesComplete && <Text style={styles.note}>{t('utilities.bill.chargesIncomplete')}</Text>}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  block: { marginTop: theme.spacing[2], gap: theme.spacing[1.5] },
  note: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  toggle: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[1], minHeight: 44 },
  toggleText: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary },
  row: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing[3] },
  name: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, flex: 1 },
  amount: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
});
