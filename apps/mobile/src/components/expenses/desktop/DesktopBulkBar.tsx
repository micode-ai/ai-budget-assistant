import { Text, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { BulkActionBar } from '@/components/BulkActionBar';
import { SelectionTotalChip } from '@/components/expenses/SelectionTotalChip';
import type { SelectionTotal } from '@/features/expenses/selectionTotal';
import type { useExpenseMultiSelect } from '@/hooks/useExpenseMultiSelect';

interface Props {
  multiSelect: ReturnType<typeof useExpenseMultiSelect>;
  selectionTotal: SelectionTotal;
  baseCurrency: string;
  hasVehicles: boolean;
  hasPets: boolean;
  hasChildren: boolean;
}

/** The actions available on the rows ticked in the desktop transactions table. */
export function DesktopBulkBar({
  multiSelect,
  selectionTotal,
  baseCurrency,
  hasVehicles,
  hasPets,
  hasChildren,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <BulkActionBar
      style={styles.bulkBarPlacement}
      label={t('expenses.bulkSelected', { count: multiSelect.selectedIds.size })}
      onClear={multiSelect.exitMultiSelect}
      clearAccessibilityLabel={t('expensesDesktop.clearSelection')}
    >
      <SelectionTotalChip total={selectionTotal} baseCurrency={baseCurrency} />
      {multiSelect.isBulkProcessing ? (
        <ActivityIndicator size="small" color={theme.colors.primary} />
      ) : (
        <>
          <Pressable
            style={styles.bulkBarButton}
            onPress={() => {
              multiSelect.setShowBulkTagPicker(false);
              multiSelect.setShowBulkCategoryPicker(true);
            }}
            accessibilityRole="button"
          >
            <Ionicons name="pricetag-outline" size={16} color={theme.colors.primary} />
            <Text style={styles.bulkBarButtonText}>{t('expenses.bulkSetCategory')}</Text>
          </Pressable>
          <Pressable
            style={styles.bulkBarButton}
            onPress={() => {
              multiSelect.setShowBulkCategoryPicker(false);
              multiSelect.setShowBulkTagPicker(true);
            }}
            accessibilityRole="button"
          >
            <Ionicons name="bookmark-outline" size={16} color={theme.colors.accent} />
            <Text style={styles.bulkBarButtonText}>{t('expenses.bulkAddTag')}</Text>
          </Pressable>
          <Pressable
            style={styles.bulkBarButton}
            onPress={() => {
              multiSelect.setShowBulkCategoryPicker(false);
              multiSelect.setShowBulkTagPicker(false);
              multiSelect.setShowBulkChildPicker(false);
              multiSelect.setShowBulkVehiclePicker(false);
              multiSelect.setShowBulkPetPicker(false);
              multiSelect.setShowBulkProjectPicker(true);
            }}
            accessibilityRole="button"
          >
            <Ionicons name="folder-outline" size={16} color={theme.colors.primary} />
            <Text style={styles.bulkBarButtonText}>{t('projects.setProject')}</Text>
          </Pressable>
          {hasVehicles && (
            <Pressable
              style={styles.bulkBarButton}
              onPress={() => {
                multiSelect.setShowBulkCategoryPicker(false);
                multiSelect.setShowBulkTagPicker(false);
                multiSelect.setShowBulkChildPicker(false);
                multiSelect.setShowBulkVehiclePicker(true);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="car-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.bulkBarButtonText}>{t('vehicles.bulkAssign')}</Text>
            </Pressable>
          )}
          {hasPets && (
            <Pressable
              style={styles.bulkBarButton}
              onPress={() => {
                multiSelect.setShowBulkCategoryPicker(false);
                multiSelect.setShowBulkTagPicker(false);
                multiSelect.setShowBulkChildPicker(false);
                multiSelect.setShowBulkVehiclePicker(false);
                multiSelect.setShowBulkPetPicker(true);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="paw-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.bulkBarButtonText}>{t('pets.bulkAssign')}</Text>
            </Pressable>
          )}
          {hasChildren && (
            <Pressable
              style={styles.bulkBarButton}
              onPress={() => {
                multiSelect.setShowBulkCategoryPicker(false);
                multiSelect.setShowBulkTagPicker(false);
                multiSelect.setShowBulkChildPicker(true);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="people-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.bulkBarButtonText}>{t('children.bulkAssign')}</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.bulkBarButton}
            onPress={multiSelect.handleBulkDelete}
            accessibilityRole="button"
          >
            <Ionicons name="trash-outline" size={16} color={theme.colors.danger} />
            <Text style={[styles.bulkBarButtonText, { color: theme.colors.danger }]}>
              {t('expenses.bulkDelete')}
            </Text>
          </Pressable>
        </>
      )}
    </BulkActionBar>
  );
}

const createStyles = (theme: Theme) => ({
  // Placement only. The box itself is `BulkActionBar`'s; the main column has no
  // horizontal padding of its own, so the bar indents itself to the gutter the
  // table below it uses.
  bulkBarPlacement: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  bulkBarButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  bulkBarButtonText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
});
