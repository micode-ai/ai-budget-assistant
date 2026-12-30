import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import React from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { SelectionTotalChip } from '@/components/expenses/SelectionTotalChip';
import type { SelectionTotal } from '@/features/expenses/selectionTotal';
import type { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import { createStyles } from './headerStyles';

type ScreenData = ReturnType<typeof useExpensesScreenData>;

interface Props {
  activeTab: ScreenData['activeTab'];
  viewMode: ScreenData['viewMode'];
  setViewMode: ScreenData['setViewMode'];
  switchTab: ScreenData['switchTab'];
  multiSelect: ScreenData['multiSelect'];
  selectionTotal: SelectionTotal;
  baseCurrency: ScreenData['baseCurrency'];
  searchVisible: boolean;
  searchQuery: string;
  searchInputRef: ScreenData['searchInputRef'];
  toggleSearch: () => void;
  handleSearchChange: (text: string) => void;
  clearSearch: () => void;
}

/** Multi-select bar OR the tabs/receipt/map/search row, then the search field. */
export function ExpensesMobileHeader(p: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { activeTab, viewMode, multiSelect } = p;

  return (
    <>
      {/* Header: multi-select bar OR segmented control */}
      {multiSelect.isMultiSelect ? (
        <View style={styles.multiSelectHeader}>
          <TouchableOpacity onPress={multiSelect.exitMultiSelect} style={styles.multiSelectCancel}>
            <Text style={styles.multiSelectCancelText}>{t('expenses.bulkCancel')}</Text>
          </TouchableOpacity>
          <View style={styles.multiSelectCountColumn}>
            <Text style={styles.multiSelectCount}>
              {t('expenses.bulkSelected', { count: multiSelect.selectedIds.size })}
            </Text>
            <SelectionTotalChip total={p.selectionTotal} baseCurrency={p.baseCurrency} />
          </View>
          <TouchableOpacity onPress={multiSelect.selectAll} style={styles.multiSelectSelectAll}>
            <Text style={styles.multiSelectSelectAllText}>{t('expenses.bulkSelectAll')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.segmentedControlRow}>
          <View style={styles.segmentedControl}>
            <TouchableOpacity
              style={[styles.segmentButton, activeTab === 'expenses' && styles.segmentButtonActive]}
              onPress={() => p.switchTab('expenses')}
            >
              <Text style={[styles.segmentText, activeTab === 'expenses' && styles.segmentTextActive]}>
                {t('expenses.tabExpenses')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentButton, activeTab === 'income' && styles.segmentButtonActive]}
              onPress={() => p.switchTab('income')}
            >
              <Text style={[styles.segmentText, activeTab === 'income' && styles.segmentTextActive]}>
                {t('expenses.tabIncome')}
              </Text>
            </TouchableOpacity>
          </View>
          {activeTab === 'expenses' && (
            <TouchableOpacity
              onPress={() => router.push('/receipts' as any)}
              style={styles.searchToggleButton}
              accessibilityRole="button"
              accessibilityLabel={t('receiptVault.title')}
            >
              <Ionicons name="receipt-outline" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          )}
          {activeTab === 'expenses' && (
            <TouchableOpacity
              onPress={() => p.setViewMode(viewMode === 'map' ? 'list' : 'map')}
              style={styles.searchToggleButton}
              accessibilityLabel={viewMode === 'map' ? t('map.listView') : t('map.mapView')}
            >
              <Ionicons
                name={viewMode === 'map' ? 'list-outline' : 'map-outline'}
                size={20}
                color={viewMode === 'map' ? theme.colors.primary : theme.colors.textSecondary}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t(p.searchVisible ? 'a11y.close' : 'common.search')} onPress={p.toggleSearch} style={styles.searchToggleButton}>
            <Ionicons
              name={p.searchVisible ? 'close' : 'search'}
              size={20}
              color={p.searchVisible ? theme.colors.primary : theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Search bar */}
      {p.searchVisible && (
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={theme.colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            ref={p.searchInputRef}
            style={styles.searchInput}
            value={p.searchQuery}
            onChangeText={p.handleSearchChange}
            placeholder={t('expenses.searchPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="never"
          />
          {p.searchQuery.length > 0 && (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={p.clearSearch} style={styles.searchClearButton}>
              <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );
}
