import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Expense } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { SheetDialog } from '@/components/SheetDialog';
import { BillBreakdown } from '@/components/utilities/BillBreakdown';
import { UtilityReadingFields } from '@/components/expenses/detail/CostFields';
import { UTILITY_UNIT_LABEL, useUtilityReadingDraft } from '@/hooks/useUtilityReadingDraft';
import type { LinkSaveResult } from '@/hooks/useExpenseLink';
import { formatDay } from '@/features/utilities/billDates';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

const SHEET_TITLE_ID = 'utility-reading-sheet-title';

/**
 * The expense screen's utility-reading card (ABA-849): the consumption (kWh, m3, GJ) that
 * turns a utility bill into data for Utilities. Shown to editors, or to anyone once a reading
 * exists. Online only - readings have no SQLite mirror; the server resolves the device id or PK,
 * and an expense it has not received yet answers 404, which the save reports. The sheet's bottom
 * inset is handled by `SheetDialog`.
 */
export function UtilityReadingSection({ expense, canEdit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const draft = useUtilityReadingDraft(expense);
  const { reading } = draft;
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!reading && !canEdit) return null;

  const canSave = draft.canSave && !isSaving;

  const open = () => {
    draft.reset();
    if (!reading) draft.setOpen(true);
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

  const summary = reading
    ? [
        t(`utilities.kinds.${reading.kind}`),
        `${Number(reading.consumption).toLocaleString(getIntlLocale())} ${UTILITY_UNIT_LABEL[reading.unit]}`,
        `${formatCurrency(Number(reading.unitPrice), expense.currencyCode)} / ${UTILITY_UNIT_LABEL[reading.unit]}`,
        reading.periodStart && reading.periodEnd
          ? `${formatDay(reading.periodStart.slice(0, 10))} – ${formatDay(reading.periodEnd.slice(0, 10))}`
          : null,
        reading.propertyLabel,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="flash-outline" size={18} color={theme.colors.textSecondary} />
        <Text style={styles.title}>{t('utilities.reading.title')}</Text>
      </View>
      {summary ? (
        <TouchableOpacity activeOpacity={canEdit ? 0.7 : 1} onPress={canEdit ? open : undefined}>
          <Text style={styles.summary}>{summary}</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={open} accessibilityRole="button">
          <Text style={styles.link}>{t('utilities.reading.add')}</Text>
        </TouchableOpacity>
      )}
      {reading?.bill && <BillBreakdown bill={reading.bill} currencyCode={expense.currencyCode} />}

      <SheetDialog
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        titleId={SHEET_TITLE_ID}
        keyboardAvoiding
        padBottom={theme.spacing[4]}
        insetFloor={theme.spacing[6]}
      >
        <Text nativeID={SHEET_TITLE_ID} style={styles.modalTitle}>
          {t('utilities.reading.title')}
        </Text>
        <View style={styles.fields}>
          <UtilityReadingFields draft={draft} currencyCode={expense.currencyCode} />
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setSheetVisible(false)}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            onPress={() => run(draft.save)}
            disabled={!canSave}
          >
            <Text style={styles.saveText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
        {reading && (
          <TouchableOpacity style={styles.deleteRow} onPress={() => run(draft.remove)} accessibilityRole="button">
            <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
            <Text style={styles.deleteText}>{t('utilities.reading.remove')}</Text>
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
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  modalTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[4] },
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
