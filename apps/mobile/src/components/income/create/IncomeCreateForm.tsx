import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  Switch,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { parseAmountExpression, isAmountExpressionInvalid } from '@/utils/amount';
import { AmountExpressionHelper } from '@/components/AmountExpressionHelper';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useIncomeStore } from '@/stores/incomeStore';
import { queuePostSaveHints, snapshotHintsAnswer } from '@/features/contextHints/queuePostSaveHints';
import { useAuthStore } from '@/stores/authStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useTagStore } from '@/stores/tagStore';
import { TagPicker } from '@/components/TagPicker';
import { SUPPORTED_CURRENCIES, formatDate, sortCategoriesAsTree } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { CreateCategoryModal } from '@/components/CreateCategoryModal';
import { DatePicker } from '@/components/DatePicker';
import { trackAction } from '@/services/telemetry';
import { fontFamilies } from '@/theme/typography';

/**
 * Prefill fields the various "hand off to the create form" flows pass today —
 * `AddDebtSheet.tsx`'s "borrow money" shortcut, `ExpenseDetailsCard.tsx`'s
 * "Record repayment" row, and `income/receipt.tsx`'s `handleEditIncome`
 * (receipt scan → manual edit). Mirrors the `useLocalSearchParams` shape the
 * route used to declare inline.
 */
export type IncomeCreatePrefill = {
  isDebt?: string;
  isDebtRepayment?: string;
  relatedDebtExpenseId?: string;
  debtContactName?: string;
  currencyCode?: string;
  amount?: string;
  description?: string;
  categoryId?: string;
};

interface IncomeCreateFormProps {
  initial?: IncomeCreatePrefill;
  onDone: () => void;
  onOpenVoice?: () => void;
  onOpenReceipt?: () => void;
}

export function IncomeCreateForm({ initial, onDone, onOpenVoice, onOpenReceipt }: IncomeCreateFormProps) {
  useEffect(() => {
    trackAction('income_manual', 'started');
  }, []);

  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const { addIncome } = useIncomeStore();
  const { user } = useAuthStore();
  const { getIncomeCategories, loadCategories, isInitialized: categoriesInitialized } = useCategoryStore();
  const { loadTags } = useTagStore();

  const isDebtRepayment = initial?.isDebtRepayment === 'true';
  const [amount, setAmount] = useState(initial?.amount || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [notes, setNotes] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initial?.categoryId || '');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [currencyCode, setCurrencyCode] = useState<Currency>(
    (initial?.currencyCode as Currency) || user?.currencyCode || 'USD',
  );
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  // Defaults to today (mirrors `expense/new.tsx`) so backdating an income no
  // longer means saving it first and editing the date afterwards.
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCreateCategory, setShowCreateCategory] = useState(false);

  // Debt state
  const [isDebt, setIsDebt] = useState(initial?.isDebt === 'true');
  const [debtContactName, setDebtContactName] = useState(initial?.debtContactName || '');
  const [debtDueDate, setDebtDueDate] = useState<Date | null>(null);
  const [showDebtDatePicker, setShowDebtDatePicker] = useState(false);

  useEffect(() => {
    if (!categoriesInitialized) loadCategories();
    loadTags();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    const numericAmount = parseAmountExpression(amount);
    if (!numericAmount || numericAmount <= 0) {
      trackAction('income_manual', 'failed');
      showAlert(t('common.error'), t('validation.invalidAmount'));
      return;
    }

    if (!description.trim()) {
      trackAction('income_manual', 'failed');
      showAlert(t('common.error'), t('validation.noDescription'));
      return;
    }

    setIsSubmitting(true);
    try {
      // The hints answer as it stands BEFORE this write (H3/H5 must never decide from a later one).
      const hintsBefore = snapshotHintsAnswer();
      const created = await addIncome({
        userId: user?.id || '',
        amount: numericAmount,
        currencyCode,
        description: description.trim(),
        notes: notes.trim() || undefined,
        categoryId: selectedCategory || undefined,
        tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
        date,
        isDebt: isDebt && !isDebtRepayment,
        isDebtRepayment,
        debtContactName: (isDebt || isDebtRepayment) ? debtContactName.trim() || undefined : undefined,
        debtDueDate: isDebt && debtDueDate ? debtDueDate : undefined,
        relatedDebtExpenseId: isDebtRepayment ? initial?.relatedDebtExpenseId : undefined,
      });
      // Context hint H3: decided now from what the device holds; never awaited, never throws.
      queuePostSaveHints({ kind: 'income', accountId: created.accountId, id: created.id, categoryId: created.categoryId }, hintsBefore);

      trackAction('income_manual', 'completed');
      onDone();
    } catch {
      trackAction('income_manual', 'failed');
      showAlert(t('common.error'), t('errors.saveFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.flex}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
          {/* Amount */}
          <View style={styles.amountContainer}>
            <TouchableOpacity
              style={styles.currencyButton}
              onPress={() => setShowCurrencyPicker(!showCurrencyPicker)}
            >
              <Text style={styles.currencyText}>
                {SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode)?.symbol || '$'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <TextInput
              style={[styles.amountInput, { color: theme.colors.success }]}
              value={amount}
              onChangeText={setAmount}
              placeholder={t('incomeNew.amountPlaceholder')}
              placeholderTextColor={theme.colors.textDisabled}
              keyboardType="decimal-pad"
              autoFocus
            />
          </View>
          <AmountExpressionHelper value={amount} onChange={setAmount} />

          {showCurrencyPicker && (
            <View style={styles.pickerContainer}>
              {SUPPORTED_CURRENCIES.map((currency) => (
                <TouchableOpacity
                  key={currency.code}
                  style={[
                    styles.pickerItem,
                    currencyCode === currency.code && styles.pickerItemSelected,
                  ]}
                  onPress={() => {
                    setCurrencyCode(currency.code);
                    setShowCurrencyPicker(false);
                  }}
                >
                  <Text style={styles.pickerSymbol}>{currency.symbol}</Text>
                  <Text style={styles.pickerLabel}>{currency.name}</Text>
                  {currencyCode === currency.code && (
                    <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Description */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('incomeNew.description')}</Text>
            <TextInput
              style={styles.textInput}
              value={description}
              onChangeText={setDescription}
              placeholder={t('incomeNew.descriptionPlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
            />
          </View>

          {/* Date — pre-filled with today; tap to backdate */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('incomeNew.date')}</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.dateButtonText}>
                {formatDate(date, undefined, getIntlLocale())}
              </Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DatePicker
                value={date}
                onChange={(selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}
          </View>

          {/* Category */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('incomeNew.category')}</Text>
            <View style={styles.categoryGrid}>
              {sortCategoriesAsTree(getIncomeCategories()).map(({ category: cat, depth }) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    depth === 1 && styles.childCategoryChip,
                    selectedCategory === cat.id && {
                      backgroundColor: cat.color,
                      borderColor: cat.color,
                    },
                  ]}
                  onPress={() =>
                    setSelectedCategory(selectedCategory === cat.id ? '' : cat.id)
                  }
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.categoryChipText,
                      selectedCategory === cat.id && styles.categoryChipTextSelected,
                    ]}
                  >
                    {getCategoryDisplayName(cat, t)}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.categoryChip, styles.addCategoryChip]}
                onPress={() => setShowCreateCategory(true)}
              >
                <Ionicons name="add" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <CreateCategoryModal
            visible={showCreateCategory}
            type="income"
            onClose={() => setShowCreateCategory(false)}
            onCreated={(categoryId) => {
              setSelectedCategory(categoryId);
              setShowCreateCategory(false);
            }}
          />

          {/* Tags */}
          <TagPicker
            selectedTagIds={selectedTagIds}
            onTagsChange={setSelectedTagIds}
            description={description}
          />

          {/* Debt Toggle */}
          {isDebtRepayment ? (
            <View style={styles.debtBanner}>
              <Ionicons name="return-down-back" size={18} color={theme.colors.warning} />
              <Text style={styles.debtBannerText}>{t('debt.isDebtRepayment')}</Text>
              {initial?.debtContactName ? (
                <Text style={styles.debtBannerContact}>{initial.debtContactName}</Text>
              ) : null}
            </View>
          ) : (
            <View style={styles.fieldContainer}>
              <View style={styles.debtToggleRow}>
                <View style={styles.debtToggleInfo}>
                  <Ionicons name="people-outline" size={20} color={theme.colors.textSecondary} />
                  <Text style={styles.debtToggleLabel}>{t('debt.borrowMoney')}</Text>
                </View>
                <Switch value={isDebt} onValueChange={setIsDebt} />
              </View>
              {isDebt && (
                <View style={styles.debtFields}>
                  <TextInput
                    style={styles.textInput}
                    placeholder={t('debt.contactNamePlaceholder')}
                    placeholderTextColor={theme.colors.textTertiary}
                    value={debtContactName}
                    onChangeText={setDebtContactName}
                  />
                  <TouchableOpacity
                    style={styles.debtDateButton}
                    onPress={() => {
                      if (debtDueDate) {
                        setDebtDueDate(null);
                        setShowDebtDatePicker(false);
                      } else {
                        setShowDebtDatePicker(true);
                      }
                    }}
                  >
                    <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                    <Text style={styles.debtDateText}>
                      {debtDueDate
                        ? `${t('debt.dueDate')}: ${debtDueDate.toLocaleDateString()}`
                        : t('debt.setDueDate')}
                    </Text>
                    {debtDueDate && (
                      <Ionicons name="close-circle" size={16} color={theme.colors.textTertiary} />
                    )}
                  </TouchableOpacity>
                  {showDebtDatePicker && (
                    <DatePicker
                      value={debtDueDate || new Date(Date.now() + 30 * 86400000)}
                      minimumDate={new Date()}
                      onChange={(selectedDate) => {
                        // `=== 'ios'` (not `!== 'android'`) so web closes too.
                        setShowDebtDatePicker(Platform.OS === 'ios');
                        if (selectedDate) setDebtDueDate(selectedDate);
                      }}
                    />
                  )}
                </View>
              )}
            </View>
          )}

          {/* Notes */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('incomeNew.notes')}</Text>
            <TextInput
              style={[styles.textInput, { minHeight: 80, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('incomeNew.notesPlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
              multiline
            />
          </View>
        </ScrollView>

        {/* Submit Button */}
        <View style={styles.footer}>
          {(onOpenVoice || onOpenReceipt) && (
            <View style={styles.captureRow}>
              {onOpenVoice && (
                <TouchableOpacity
                  style={styles.captureButton}
                  onPress={onOpenVoice}
                >
                  <Ionicons name="mic-outline" size={22} color={theme.colors.success} />
                </TouchableOpacity>
              )}
              {onOpenReceipt && (
                <TouchableOpacity
                  style={styles.captureButton}
                  onPress={onOpenReceipt}
                >
                  <Ionicons name="document-text-outline" size={22} color={theme.colors.success} />
                </TouchableOpacity>
              )}
            </View>
          )}
          <TouchableOpacity
            style={[styles.submitButton, (isSubmitting || isAmountExpressionInvalid(amount)) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting || isAmountExpressionInvalid(amount)}
          >
            <Ionicons name="checkmark" size={22} color={theme.colors.onSemantic} />
            <Text style={styles.submitButtonText}>
              {isSubmitting ? t('incomeNew.saving') : t('incomeNew.saveIncome')}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing[6],
  },
  amountContainer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: theme.spacing[8],
    paddingVertical: theme.spacing[4],
  },
  currencyButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    marginRight: theme.spacing[3],
    gap: theme.spacing[1],
  },
  currencyText: {
    fontSize: 24,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  amountInput: {
    fontSize: 48,
    fontFamily: fontFamilies.bold,
    minWidth: 120,
    textAlign: 'center' as const,
  },
  pickerContainer: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing[6],
    overflow: 'hidden' as const,
  },
  pickerItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[3.5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pickerItemSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  pickerSymbol: {
    fontSize: 18,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
    width: 30,
  },
  pickerLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  fieldContainer: {
    marginBottom: theme.spacing[6],
  },
  fieldLabel: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  dateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[4],
    paddingHorizontal: theme.spacing[4],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
  },
  dateButtonText: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  textInput: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  categoryGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  childCategoryChip: { marginLeft: theme.spacing[3] },
  categoryChip: {
    width: '31%' as const,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  addCategoryChip: {
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryChipText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  categoryChipTextSelected: {
    color: theme.colors.textInverse,
    fontWeight: '600' as const,
  },
  footer: {
    padding: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: theme.spacing[3],
  },
  captureRow: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[4],
  },
  captureButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: theme.colors.success,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.surface,
  },
  submitButton: {
    backgroundColor: theme.colors.success,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    gap: theme.spacing[2],
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    ...theme.textStyles.h3,
    color: theme.colors.onSemantic,
  },
  // Debt styles
  debtBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.warningLight || theme.colors.surfaceSecondary,
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing[6],
  },
  debtBannerText: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.warning,
  },
  debtBannerContact: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginLeft: 'auto' as const,
  },
  debtToggleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  debtToggleInfo: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  debtToggleLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  debtFields: {
    marginTop: theme.spacing[3],
    gap: theme.spacing[3],
  },
  debtDateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
  },
  debtDateText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
});
