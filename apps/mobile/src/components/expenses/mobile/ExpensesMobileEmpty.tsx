import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import React from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { createStyles } from './emptyStyles';

/** Empty state of the phone list: spinner while the first load is in flight, else the "add first" card. */
export function ExpensesMobileEmpty({ kind, loading }: { kind: 'expense' | 'income'; loading: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  if (loading) {
    return (
      <View style={styles.emptyState}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }
  if (kind === 'expense') {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="receipt-outline" size={64} color={theme.colors.textDisabled} />
        <Text style={styles.emptyTitle}>{t('expenses.noExpenses')}</Text>
        <Text style={styles.emptySubtitle}>{t('expenses.addFirst')}</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => router.push('/expense/new')}>
          <Text style={styles.addButtonText}>{t('expenses.addExpense')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={styles.emptyState}>
      <Ionicons name="trending-up-outline" size={64} color={theme.colors.textDisabled} />
      <Text style={styles.emptyTitle}>{t('incomes.noIncomes')}</Text>
      <Text style={styles.emptySubtitle}>{t('incomes.addFirst')}</Text>
      <TouchableOpacity
        style={[styles.addButton, { backgroundColor: theme.colors.success }]}
        onPress={() => router.push('/income/new')}
      >
        <Text style={[styles.addButtonText, { color: theme.colors.onSemantic }]}>{t('incomes.addIncome')}</Text>
      </TouchableOpacity>
    </View>
  );
}
