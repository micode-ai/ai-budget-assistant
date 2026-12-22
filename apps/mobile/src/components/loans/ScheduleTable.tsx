import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import type { ScheduleRow } from '@/features/loans/amortization';
import { loanDate, loanMoney } from '@/features/loans/loanText';
import { createLoanStyles } from './loanStyles';

interface Props {
  rows: ScheduleRow[];
  matched: Set<number>;
  currencyCode: string;
  today: string;
}

/** The next year of instalments; the whole schedule (up to 600 rows) on request. */
export function ScheduleTable({ rows, matched, currencyCode, today }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createLoanStyles);
  const table = useStyles(createStyles);
  const [all, setAll] = useState(false);
  const paid = rows.filter((row) => row.date <= today).length;
  const from = Math.max(0, paid - 3);
  const shown = all ? rows : rows.slice(from, from + 12);

  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('loans.schedule')}</Text>
      {shown.map((row) => (
        <View key={row.index} style={[styles.row, table.line]}>
          <View style={table.left}>
            <View style={table.dateRow}>
              <Text style={row.date <= today ? styles.caption : styles.label}>{loanDate(row.date)}</Text>
              {matched.has(row.index) && (
                <Ionicons name="checkmark-circle" size={14} color={theme.colors.success} accessibilityLabel={t('loans.matched')} />
              )}
            </View>
            <Text style={styles.caption}>
              {t('loans.split', {
                principal: loanMoney(row.principal, currencyCode),
                interest: loanMoney(row.interest, currencyCode),
              })}
            </Text>
          </View>
          <View>
            <Text style={styles.value}>{loanMoney(row.payment, currencyCode)}</Text>
            <Text style={[styles.caption, table.right]}>{loanMoney(row.balance, currencyCode)}</Text>
          </View>
        </View>
      ))}
      {rows.length > 12 && (
        <Button label={t(all ? 'loans.showLess' : 'loans.showAll')} size="sm" variant="secondary" onPress={() => setAll(!all)} />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  line: { paddingVertical: theme.spacing[1], borderTopWidth: 1, borderTopColor: theme.colors.borderLight },
  left: { flex: 1 },
  dateRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[1] },
  right: { textAlign: 'right' as const },
});
