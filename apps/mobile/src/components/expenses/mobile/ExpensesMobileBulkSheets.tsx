import { View, Text, TouchableOpacity, ScrollView, Modal } from 'react-native';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Child, Category, Tag } from '@budget/shared-types';
import { useTheme, useStyles } from '@/theme';
import { BulkTagPickerSheet } from '@/components/BulkTagPickerSheet';
import { BulkChildPickerSheet } from '@/components/children/BulkChildPickerSheet';
import { BulkVehiclePickerSheet } from '@/components/vehicles/BulkVehiclePickerSheet';
import { BulkPetPickerSheet } from '@/components/pets/BulkPetPickerSheet';
import { BulkProjectPickerSheet } from '@/components/projects/BulkProjectPickerSheet';
import { categoryLabel } from '@/utils/entityLabel';
import type { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import type { useVehicles } from '@/features/vehicles/useVehicles';
import type { usePets } from '@/features/pets/usePets';
import { createStyles } from './bulkSheetStyles';

type MultiSelect = ReturnType<typeof useExpensesScreenData>['multiSelect'];

interface Props {
  multiSelect: MultiSelect;
  categories: Category[];
  allTags: Tag[];
  activeChildren: Child[];
  vehicles: ReturnType<typeof useVehicles>['vehicles'];
  pets: ReturnType<typeof usePets>['pets'];
}

/** The bottom-anchored bulk pickers (category, tag, project, child, vehicle, pet). */
export function ExpensesMobileBulkSheets({ multiSelect: m, categories, allTags, activeChildren, vehicles, pets }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  // Bottom-anchored in an edge-to-edge app: the last row must clear the system nav bar (ABA-483).
  const sheetPaddingBottom = theme.spacing[10] + insets.bottom;
  const sheetStyle = [styles.modalSheet, { backgroundColor: theme.colors.surface, paddingBottom: sheetPaddingBottom }];
  const liveCategories = pickableCategories(categories);

  const sheet = (visible: boolean, close: () => void, body: React.ReactNode, tappableSheet: boolean) => (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={close}>
        {tappableSheet ? (
          <TouchableOpacity activeOpacity={1} style={sheetStyle}>
            {body}
          </TouchableOpacity>
        ) : (
          <View style={sheetStyle}>{body}</View>
        )}
      </TouchableOpacity>
    </Modal>
  );

  const closeCategory = () => m.setShowBulkCategoryPicker(false);
  const closeTag = () => m.setShowBulkTagPicker(false);
  const closeChild = () => m.setShowBulkChildPicker(false);
  const closeVehicle = () => m.setShowBulkVehiclePicker(false);
  const closePet = () => m.setShowBulkPetPicker(false);
  const closeProject = () => m.setShowBulkProjectPicker(false);

  return (
    <>
      {sheet(
        m.showBulkCategoryPicker,
        closeCategory,
        <>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>{t('expenses.bulkSetCategory')}</Text>
            <TouchableOpacity onPress={closeCategory}>
              <Text style={[styles.modalAction, { color: theme.colors.primary }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 360 }}>
            {liveCategories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.modalRow, { borderBottomColor: theme.colors.divider }]}
                onPress={() => m.handleBulkSetCategory(cat.id)}
              >
                <Ionicons
                  name={(cat.icon as any) || 'pricetag-outline'}
                  size={18}
                  color={theme.colors.primary}
                  style={{ marginRight: 8 }}
                />
                <Text style={[styles.modalRowText, { color: theme.colors.textPrimary }]}>{categoryLabel(cat)}</Text>
              </TouchableOpacity>
            ))}
            {liveCategories.length === 0 && (
              <Text style={[styles.modalEmpty, { color: theme.colors.textTertiary }]}>{t('expenses.categoryAll')}</Text>
            )}
          </ScrollView>
        </>,
        false,
      )}
      {sheet(
        m.showBulkTagPicker,
        closeTag,
        <BulkTagPickerSheet tags={allTags} onConfirm={m.handleBulkAddTags} onClose={closeTag} />,
        false,
      )}
      {sheet(
        m.showBulkProjectPicker,
        closeProject,
        // Mounted only while open, so it always starts at the first step.
        m.showBulkProjectPicker ? (
          <BulkProjectPickerSheet
            selectedIds={m.selectedIds}
            onConfirm={(projectId) => void m.handleBulkSetProject(projectId)}
            onClose={closeProject}
          />
        ) : null,
        true,
      )}
      {sheet(
        m.showBulkChildPicker,
        closeChild,
        <BulkChildPickerSheet
          children={activeChildren}
          onConfirm={(ids) => void m.handleBulkAssignChildren(ids)}
          onClose={closeChild}
        />,
        true,
      )}
      {sheet(
        m.showBulkVehiclePicker,
        closeVehicle,
        <BulkVehiclePickerSheet
          vehicles={vehicles}
          count={m.selectedIds.size}
          onConfirm={(vehicleId, kind) => void m.handleBulkAssignVehicle(vehicleId, kind)}
          onClose={closeVehicle}
        />,
        true,
      )}
      {sheet(
        m.showBulkPetPicker,
        closePet,
        <BulkPetPickerSheet
          pets={pets}
          count={m.selectedIds.size}
          onConfirm={(petId, kind) => void m.handleBulkAssignPet(petId, kind)}
          onClose={closePet}
        />,
        true,
      )}
    </>
  );
}
