import { View, Text, TouchableOpacity } from 'react-native';
import React from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { LoadGate } from '@/components/shared/LoadGate';
import type { LoadStatus } from '@/features/loading/loadStatus';
import { EmptyState } from '@/components/shared/EmptyState';
import { createStyles } from './emptyStyles';

interface Props {
  kind: 'expense' | 'income';
  status: LoadStatus;
  onRetry: () => void;
  /** Set when a filter or the search is on: the list is empty because of them, not because nothing was added. */
  onClearFilters?: () => void;
}

/** Empty state of the phone list: placeholders until the first answer, a retry when it failed, "nothing found" under filters, else "add first". */
export function ExpensesMobileEmpty({ kind, status, onRetry, onClearFilters }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  if (status !== 'ready') return <LoadGate failed={status === 'failed'} onRetry={onRetry} rows={7} />;
  if (onClearFilters) {
    return (
      <EmptyState
        icon="search-outline"
        title={t('expenses.nothingFound')}
        body={t('expenses.nothingFoundHint')}
        action={{ label: t('expenses.clearFilters'), onPress: onClearFilters }}
        style={styles.emptyState}
      />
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
