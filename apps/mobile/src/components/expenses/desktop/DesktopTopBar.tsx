import type { RefObject } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { FacetRailTrigger } from './FacetRail';

interface Props {
  searchInputRef: RefObject<TextInput | null>;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  /** Below the facet rail's width the rail is a dropdown this bar opens. */
  collapsed: boolean;
  activeFacetCount: number;
  facetsOpen: boolean;
  onToggleFacets: () => void;
  showViewToggle: boolean;
  viewMode: 'list' | 'map';
  onViewModeChange: (mode: 'list' | 'map') => void;
  canEdit: boolean;
  onAddIncome: () => void;
  onAddExpense: () => void;
  /** Set only while an expense draft exists; long-pressing "Add expense" resumes it. */
  onResumeDraft?: () => void;
}

/** Search, list/map toggle, receipt vault and the add buttons of desktop transactions. */
export function DesktopTopBar({
  searchInputRef,
  searchQuery,
  onSearchChange,
  collapsed,
  activeFacetCount,
  facetsOpen,
  onToggleFacets,
  showViewToggle,
  viewMode,
  onViewModeChange,
  canEdit,
  onAddIncome,
  onAddExpense,
  onResumeDraft,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.topBar}>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={theme.colors.textTertiary} />
        <TextInput
          ref={searchInputRef}
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder={t('expenses.searchPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
        />
        {searchQuery.length > 0 && (
          <Pressable accessibilityLabel={t('common.clear')} onPress={() => onSearchChange('')} accessibilityRole="button">
            <Ionicons name="close-circle" size={16} color={theme.colors.textTertiary} />
          </Pressable>
        )}
      </View>

      <View style={styles.topBarRight}>
        {collapsed && (
          <FacetRailTrigger
            activeCount={activeFacetCount}
            open={facetsOpen}
            onPress={onToggleFacets}
          />
        )}

        {showViewToggle && (
          <View style={styles.viewToggle}>
            <Pressable
              onPress={() => onViewModeChange('list')}
              accessibilityRole="button"
              style={[styles.viewToggleButton, viewMode === 'list' && styles.viewToggleButtonActive]}
            >
              <Ionicons
                name="list-outline"
                size={16}
                color={viewMode === 'list' ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text
                style={[styles.viewToggleText, viewMode === 'list' && styles.viewToggleTextActive]}
              >
                {t('map.listView')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onViewModeChange('map')}
              accessibilityRole="button"
              style={[styles.viewToggleButton, viewMode === 'map' && styles.viewToggleButtonActive]}
            >
              <Ionicons
                name="map-outline"
                size={16}
                color={viewMode === 'map' ? theme.colors.primary : theme.colors.textSecondary}
              />
              <Text
                style={[styles.viewToggleText, viewMode === 'map' && styles.viewToggleTextActive]}
              >
                {t('map.mapView')}
              </Text>
            </Pressable>
          </View>
        )}

        {/* The receipt vault (ABA-871): browsing saved receipts is a way of
            finding a transaction, so it lives beside the transactions, not
            in settings. Not behind canEdit — a viewer may read receipts. */}
        <View style={styles.viewToggle}>
          <Pressable
            onPress={() => router.push('/receipts' as any)}
            accessibilityRole="button"
            style={styles.viewToggleButton}
          >
            <Ionicons name="receipt-outline" size={16} color={theme.colors.textSecondary} />
            <Text style={styles.viewToggleText}>{t('receiptVault.title')}</Text>
          </Pressable>
        </View>

        {canEdit && (
          <>
            {/* Income needs its own entry point here: this table shows both
                streams (decision 8), so an "add" affordance that can only
                ever produce an expense contradicts what is on screen. Kept
                secondary — spending is the far more frequent action, and two
                equally loud primary buttons would say otherwise. */}
            <Pressable
              style={styles.addIncomeButton}
              onPress={onAddIncome}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={theme.colors.success} />
              <Text style={styles.addIncomeButtonText}>{t('incomes.addIncome')}</Text>
            </Pressable>
            <Pressable
              style={styles.addButton}
              onPress={onAddExpense}
              onLongPress={onResumeDraft}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color={theme.colors.textInverse} />
              <Text style={styles.addButtonText}>{t('expenses.addExpense')}</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  searchBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    flex: 1,
    maxWidth: 360,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  topBarRight: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  viewToggle: {
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: 3,
  },
  viewToggleButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.md,
  },
  viewToggleButtonActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.sm,
  },
  viewToggleText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  viewToggleTextActive: {
    color: theme.colors.textPrimary,
  },
  addButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius.lg,
  },
  addButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
  addIncomeButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    borderWidth: 1,
    borderColor: theme.colors.success,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius.lg,
  },
  addIncomeButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.success,
  },
});
