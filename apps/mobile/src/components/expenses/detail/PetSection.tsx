import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { SheetDialog } from '@/components/SheetDialog';
import { FormChip } from '@/components/shared/FormChip';
import { usePetCostDraft } from '@/hooks/usePetCostDraft';
import type { LinkSaveResult } from '@/hooks/useExpenseLink';
import { petCostSummary } from '@/features/pets/petDisplay';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { PetKindFields } from './CostFields';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

const SHEET_TITLE_ID = 'pet-cost-sheet-title';

/**
 * The expense screen's Pet section (ABA-833): which pet this expense is for and
 * the kind of cost, or none. Mirrors the vehicles' Car section (FuelSection),
 * and is hosted by both the phone screen (`app/expense/[id].tsx`) and the
 * desktop dialog (`ExpenseDialog`).
 *
 * Drawn only when the account has a pet (or this expense already carries a pet
 * cost). A choice made here is a person's decision: the server writes it with
 * `source: null`, so a category rule never overrides it, and "Not a pet cost"
 * on an expense a rule claims leaves a tombstone rather than letting the rule
 * put it back. Online only, like the rest of pets; the server resolves the
 * device id or the PK.
 */
export function PetSection({ expense, canEdit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const draft = usePetCostDraft(expense);
  const { cost, pets } = draft;
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (pets.length === 0 && !cost) return null;
  if (!cost && !canEdit) return null;

  const pet = cost ? pets.find((p) => p.id === cost.petId) : undefined;

  const open = () => {
    draft.reset();
    if (!cost) draft.pick(pets[0]?.id ?? null);
    setSheetVisible(true);
  };

  const run = async (write: () => Promise<LinkSaveResult>) => {
    if (isSaving) return;
    setIsSaving(true);
    const result = await write();
    setIsSaving(false);
    if (result.ok) setSheetVisible(false);
    else showAlert(t('common.error'), result.message);
  };

  const summary = cost ? petCostSummary(pet?.name, t(`pets.kind_${cost.kind}`)) : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="paw-outline" size={18} color={theme.colors.textSecondary} />
        <Text style={styles.title}>{t('pets.expenseSection')}</Text>
      </View>
      {summary ? (
        <TouchableOpacity
          activeOpacity={canEdit ? 0.7 : 1}
          onPress={canEdit ? open : undefined}
          accessibilityRole={canEdit ? 'button' : undefined}
        >
          <Text style={styles.summary}>{summary}</Text>
          {cost?.source === 'category' && <Text style={styles.sourceHint}>{t('pets.byCategoryRule')}</Text>}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={open} accessibilityRole="button">
          <Text style={styles.link}>{t('pets.markAsPetCost')}</Text>
        </TouchableOpacity>
      )}

      <SheetDialog
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        titleId={SHEET_TITLE_ID}
        padBottom={theme.spacing[4]}
        insetFloor={theme.spacing[6]}
      >
        <Text nativeID={SHEET_TITLE_ID} style={styles.modalTitle}>
          {t('pets.expenseSection')}
        </Text>
        {pets.length > 1 && (
          <>
            <Text style={styles.fieldLabel}>{t('pets.whichPet')}</Text>
            <View style={styles.chips}>
              {pets.map((p) => (
                <FormChip
                  key={p.id}
                  role="radio"
                  label={p.name}
                  selected={draft.petId === p.id}
                  onPress={() => draft.pick(p.id)}
                />
              ))}
            </View>
          </>
        )}
        <View style={styles.fields}>
          <PetKindFields draft={draft} />
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setSheetVisible(false)}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, (!draft.petId || isSaving) && styles.saveButtonDisabled]}
            onPress={() => run(draft.save)}
            disabled={!draft.petId || isSaving}
          >
            <Text style={styles.saveText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
        {cost && (
          <TouchableOpacity style={styles.deleteRow} onPress={() => run(draft.remove)} disabled={isSaving} accessibilityRole="button">
            <Ionicons name="close-circle-outline" size={18} color={theme.colors.danger} />
            <Text style={styles.deleteText}>{t('pets.notPetCost')}</Text>
          </TouchableOpacity>
        )}
      </SheetDialog>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  title: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  summary: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  sourceHint: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: 2 },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  modalTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[4] },
  fieldLabel: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[2] },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  fields: { marginBottom: theme.spacing[4] },
  actions: { flexDirection: 'row' as const, gap: theme.spacing[3] },
  cancelButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cancelText: { fontSize: 16, fontFamily: fontFamilies.medium, color: theme.colors.textSecondary },
  saveButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveText: { fontSize: 16, fontFamily: fontFamilies.semiBold, color: theme.colors.textInverse },
  deleteRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  deleteText: { ...theme.textStyles.bodyMedium, color: theme.colors.danger },
});
