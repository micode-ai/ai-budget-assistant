import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useCategoryStore } from '../stores/categoryStore';
import { getCategoryDisplayName } from '../utils/categoryDisplayName';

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
  const { getExpenseCategories } = useCategoryStore();
  const categories = getExpenseCategories();
  const [splits, setSplits] = useState<Split[]>(
    initialSplits || [],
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
            <View style={[styles.colorDot, { backgroundColor: categories.find(c => c.id === split.categoryId)?.color || '#6B7280' }]} />
            <Text style={styles.categoryName} numberOfLines={1}>{split.categoryName}</Text>
            <Ionicons name="chevron-down" size={14} color="#9CA3AF" />
          </TouchableOpacity>

          <TextInput
            style={styles.amountInput}
            value={split.amountText ?? (split.amount > 0 ? split.amount.toString() : '')}
            onChangeText={(text) => updateSplitAmount(index, text)}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.percentage}>
            {split.percentage.toFixed(0)}%
          </Text>

          <TouchableOpacity onPress={() => removeSplit(index)} style={styles.removeBtn}>
            <Ionicons name="trash-outline" size={18} color="#EF4444" />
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
          <Ionicons name="add-circle-outline" size={20} color="#6366F1" />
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
                  <View style={[styles.colorDot, { backgroundColor: cat.color || '#6B7280' }]} />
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

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 16,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  categorySelector: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  categoryName: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
  },
  amountInput: {
    width: 80,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 14,
    textAlign: 'right',
    color: '#111827',
  },
  percentage: {
    width: 40,
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'right',
  },
  removeBtn: {
    padding: 4,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    marginBottom: 16,
  },
  addText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 14,
    color: '#6B7280',
  },
  confirmBtn: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  confirmText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 32,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  modalList: {
    paddingHorizontal: 8,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  categoryOptionText: {
    fontSize: 15,
    color: '#374151',
  },
});
