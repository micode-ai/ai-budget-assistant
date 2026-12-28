import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import type { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import { createStyles } from './bulkBarStyles';

type MultiSelect = ReturnType<typeof useExpensesScreenData>['multiSelect'];

interface Props {
  multiSelect: MultiSelect;
  canEdit: boolean;
  hasVehicles: boolean;
  hasPets: boolean;
  hasChildren: boolean;
}

/** Bottom bar of the multi-select mode. Opening one picker closes the others. */
export function ExpensesMobileBulkBar({ multiSelect: m, canEdit, hasVehicles, hasPets, hasChildren }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const none = m.selectedIds.size === 0;

  const closeAll = () => {
    m.setShowBulkCategoryPicker(false);
    m.setShowBulkTagPicker(false);
    m.setShowBulkChildPicker(false);
    m.setShowBulkVehiclePicker(false);
    m.setShowBulkPetPicker(false);
    m.setShowBulkProjectPicker(false);
  };

  const actions: { key: string; show: boolean; icon: any; color: string; label: string; onPress: () => void }[] = [
    {
      key: 'category', show: true, icon: 'pricetag-outline', color: theme.colors.primary, label: t('expenses.bulkSetCategory'),
      onPress: () => { closeAll(); m.setShowBulkCategoryPicker(true); },
    },
    {
      key: 'tag', show: true, icon: 'bookmark-outline', color: theme.colors.accent, label: t('expenses.bulkAddTag'),
      onPress: () => { closeAll(); m.setShowBulkTagPicker(true); },
    },
    {
      key: 'project', show: canEdit, icon: 'folder-outline', color: theme.colors.primary, label: t('projects.bulkShort'),
      onPress: () => { closeAll(); m.setShowBulkProjectPicker(true); },
    },
    {
      key: 'vehicle', show: canEdit && hasVehicles, icon: 'car-outline', color: theme.colors.primary, label: t('vehicles.bulkAssignShort'),
      onPress: () => { closeAll(); m.setShowBulkVehiclePicker(true); },
    },
    {
      key: 'pet', show: canEdit && hasPets, icon: 'paw-outline', color: theme.colors.primary, label: t('pets.bulkAssignShort'),
      onPress: () => { closeAll(); m.setShowBulkPetPicker(true); },
    },
    {
      key: 'child', show: canEdit && hasChildren, icon: 'people-outline', color: theme.colors.primary, label: t('children.bulkAssignShort'),
      onPress: () => { closeAll(); m.setShowBulkChildPicker(true); },
    },
    {
      key: 'delete', show: true, icon: 'trash-outline', color: theme.colors.danger, label: t('expenses.bulkDelete'),
      onPress: m.handleBulkDelete,
    },
  ];

  return (
    <View style={styles.bulkActionBar}>
      {m.isBulkProcessing ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : (
        actions
          .filter((a) => a.show)
          .map((a) => (
            <TouchableOpacity key={a.key} style={styles.bulkActionButton} onPress={a.onPress} disabled={none}>
              <Ionicons name={a.icon} size={20} color={none ? theme.colors.textDisabled : a.color} />
              <Text
                style={[
                  styles.bulkActionText,
                  none && styles.bulkActionTextDisabled,
                  a.key === 'delete' && { color: none ? theme.colors.textDisabled : theme.colors.danger },
                ]}
              >
                {a.label}
              </Text>
            </TouchableOpacity>
          ))
      )}
    </View>
  );
}
