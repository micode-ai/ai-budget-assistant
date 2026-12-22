import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useTranslation } from 'react-i18next';
import { useCategoryStore } from '../stores/categoryStore';
import { getCategoryDisplayName } from '../utils/categoryDisplayName';
import { useTheme, type Theme } from '../theme/ThemeContext';
import { useStyles } from '../theme/useStyles';

interface Split {
  categoryId: string;
  categoryName: string;
  amount: number;
  percentage: number;
  notes?: string;
  // Raw text shown in the amount field. Kept separate from `amount` so what the
  // user types (e.g. "5." or "0.0") is preserved instead of being mangled by a
  // parseFloat round-trip on every keystroke.
  amountText?: string;
}

interface SplitEditorProps {
  totalAmount: number;
  currencyCode: string;
  initialSplits?: Split[];
  onSplitsChange: (splits: Split[]) => void;
  onCancel: () => void;
  /**
   * Editing an EXISTING split (ABA-885): fewer than two rows is a valid answer,
   * not an error. One row is handed back covering the whole total (the parent
   * collapses the split into that category); zero rows means "no split".
   * Off for the create form, where a split must have two categories.
   */
  allowCollapse?: boolean;
}

export const SplitEditor: React.FC<SplitEditorProps> = ({
  totalAmount,
  currencyCode,
  initialSplits,
  onSplitsChange,
  onCancel,
  allowCollapse = false,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const allCategories = useCategoryStore((s) => s.categories);
  const [splits, setSplits] = useState<Split[]>(
    initialSplits || [],
  );
  const categories = pickableCategories(allCategories, splits.map((s) => s.categoryId)).filter(
    (c) => c.type === 'expense',
  );
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);

  const remainingAmount = totalAmount - splits.reduce((sum, s) => sum + s.amount, 0);

  const addSplit = useCallback(() => {
    const usedIds = new Set(splits.map(s => s.categoryId));
    const availableCategory = categories.find(c => !usedIds.has(c.id));
    if (!availableCategory) return;

    const amount = Math.max(0, Math.round(remainingAmount * 100) / 100);
    const newSplit: Split = {
      categoryId: availableCategory.id,
      categoryName: getCategoryDisplayName(availableCategory, t),
      amount,
      percentage: totalAmount > 0 ? Math.max(0, (amount / totalAmount) * 100) : 0,
      amountText: amount > 0 ? String(amount) : '',
    };
    setSplits([...splits, newSplit]);
  }, [splits, categories, remainingAmount, totalAmount, t]);

  const removeSplit = useCallback((index: number) => {
    setSplits(splits.filter((_, i) => i !== index));
  }, [splits]);

  const updateSplitAmount = useCallback((index: number, amountStr: string) => {
    // Keep digits + a single decimal separator; preserve the user's raw text.
    const normalized = amountStr.replace(',', '.').replace(/[^0-9.]/g, '');
    const amount = parseFloat(normalized) || 0;
    const newSplits = [...splits];
    newSplits[index] = {
      ...newSplits[index],
      amount,
      amountText: normalized,
      percentage: totalAmount > 0 ? (amount / totalAmount) * 100 : 0,
    };
    setSplits(newSplits);
  }, [splits, totalAmount]);

  const selectCategory = useCallback((categoryId: string) => {
    if (pickerIndex === null) return;
    const cat = categories.find(c => c.id === categoryId);
    if (!cat) { setPickerIndex(null); return; }
    const newSplits = [...splits];
    newSplits[pickerIndex] = {
      ...newSplits[pickerIndex],
      categoryId: cat.id,
      categoryName: getCategoryDisplayName(cat, t),
    };
    setSplits(newSplits);
    setPickerIndex(null);
  }, [pickerIndex, splits, categories, t]);

  const handleConfirm = useCallback(() => {
    if (allowCollapse && splits.length < 2) {
      // One category left = the whole expense in it; the amount the user typed
      // on a lone row is irrelevant, so no total check.
      onSplitsChange(
        splits.map(({ amountText: _amountText, ...rest }) => ({
          ...rest,
          amount: totalAmount,
          percentage: 100,
        })),
      );
      return;
    }
    const total = splits.reduce((sum, s) => sum + s.amount, 0);
    if (Math.abs(total - totalAmount) > 0.01) {
      showAlert(
        t('splits.totalMustMatch') || 'Total must match',
        `Split total: ${total.toFixed(2)}, Expense: ${totalAmount.toFixed(2)}`,
      );
      return;
    }
    if (splits.length < 2) {
      showAlert('', t('splits.addCategory') || 'Add at least 2 categories');
      return;
    }
    // Strip the internal display-only field before handing splits to the parent.
    onSplitsChange(splits.map(({ amountText: _amountText, ...rest }) => rest));
  }, [splits, totalAmount, onSplitsChange, allowCollapse, t]);

  // Categories available in the picker = all except those used by OTHER splits
  // (the currently-edited split may keep its own category).
  const usedByOthers = new Set(
    splits.filter((_, i) => i !== pickerIndex).map(s => s.categoryId),
  );
  const pickerCategories = categories.filter(c => !usedByOthers.has(c.id));

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('splits.splitExpense') || 'Split Expense'}</Text>
      <Text style={styles.subtitle}>
        {t('splits.remainingAmount', { amount: `${currencyCode} ${remainingAmount.toFixed(2)}` }) ||
          `Remaining: ${currencyCode} ${remainingAmount.toFixed(2)}`}
      </Text>

      {splits.map((split, index) => (
        <View key={index} style={styles.splitRow}>
          <TouchableOpacity style={styles.categorySelector} onPress={() => setPickerIndex(index)}>
            <View style={[styles.colorDot, { backgroundColor: categories.find(c => c.id === split.categoryId)?.color || colors.textTertiary }]} />
            <Text style={styles.categoryName} numberOfLines={1}>{split.categoryName}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.textTertiary} />
          </TouchableOpacity>

          <TextInput
            style={styles.amountInput}
            value={split.amountText ?? (split.amount > 0 ? split.amount.toString() : '')}
            onChangeText={(text) => updateSplitAmount(index, text)}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textTertiary}
          />

          <Text style={styles.percentage}>
            {split.percentage.toFixed(0)}%
          </Text>

          <TouchableOpacity
            onPress={() => removeSplit(index)}
            style={styles.removeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.delete')}
            hitSlop={8}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      ))}

      {allowCollapse && splits.length < 2 && (
        <Text style={styles.subtitle}>
          {splits.length === 1 ? t('splits.collapseToOneHint') : t('splits.collapseToNoneHint')}
        </Text>
      )}

      {splits.length < 10 && (
        <TouchableOpacity onPress={addSplit} style={styles.addBtn}>
          <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
          <Text style={styles.addText}>{t('splits.addCategory') || 'Add Category'}</Text>
        </TouchableOpacity>
      )}

      <View style={styles.actions}>
        <TouchableOpacity onPress={onCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>{t('common.cancel') || 'Cancel'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleConfirm} style={styles.confirmBtn}>
          <Text style={styles.confirmText}>{t('splits.confirmSplit') || 'Confirm Split'}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={pickerIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerIndex(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setPickerIndex(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>{t('splits.selectCategory') || 'Select category'}</Text>
            <ScrollView style={styles.modalList}>
              {pickerCategories.map((cat) => (
                <TouchableOpacity key={cat.id} style={styles.categoryOption} onPress={() => selectCategory(cat.id)}>
                  <View style={[styles.colorDot, { backgroundColor: cat.color || colors.textTertiary }]} />
                  <Text style={styles.categoryOptionText}>{getCategoryDisplayName(cat, t)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const createStyles = (theme: Theme) => ({
  container: {
    padding: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginBottom: 16,
  },
  splitRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginBottom: 12,
    gap: 8,
  },
  categorySelector: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  categoryName: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  amountInput: {
    ...theme.textStyles.body,
    width: 80,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    textAlign: 'right' as const,
    color: theme.colors.textPrimary,
  },
  percentage: {
    ...theme.textStyles.caption,
    width: 40,
    color: theme.colors.textTertiary,
    textAlign: 'right' as const,
  },
  removeBtn: {
    padding: 4,
  },
  addBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    paddingVertical: 8,
    marginBottom: 16,
  },
  addText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textLink,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: 12,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cancelText: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
  },
  confirmBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  confirmText: {
    ...theme.textStyles.bodyMedium,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.textInverse,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'center' as const,
    padding: 32,
  },
  modalCard: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 12,
    maxHeight: '70%' as const,
  },
  modalTitle: {
    ...theme.textStyles.bodyMedium,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  modalList: {
    paddingHorizontal: 8,
  },
  categoryOption: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  categoryOptionText: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
});
