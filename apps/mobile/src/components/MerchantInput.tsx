import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useExpenseStore } from '@/stores/expenseStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { MerchantPickerSheet } from '@/components/MerchantPickerSheet';
import { fontFamilies } from '@/theme/typography';

interface MerchantInputProps {
  value: string;
  onChangeText: (text: string) => void;
  /**
   * One line for a form row that draws its own label: no box, right-aligned, and the suggestions
   * only after the field was focused.
   */
  compact?: boolean;
}

export const MerchantInput: React.FC<MerchantInputProps> = ({ value, onChangeText, compact = false }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const getDistinctMerchants = useExpenseStore((s) => s.getDistinctMerchants);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [suggesting, setSuggesting] = useState(!compact);

  const allMerchants = useMemo(() => getDistinctMerchants(), [getDistinctMerchants]);
  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    const matches = q
      ? allMerchants.filter((m) => m.toLowerCase().includes(q) && m.toLowerCase() !== q)
      : allMerchants;
    return matches.slice(0, 6);
  }, [allMerchants, value]);

  return (
    <View style={compact ? styles.compactContainer : styles.container}>
      {!compact && <Text style={styles.label}>{t('expenses.merchant')}</Text>}
      <View style={styles.inputRow}>
        <TextInput
          style={[compact ? styles.compactInput : styles.input, styles.inputFlex]}
          accessibilityLabel={t('expenses.merchant')}
          onFocus={() => setSuggesting(true)}
          value={value}
          onChangeText={onChangeText}
          placeholder={t('expenses.merchantPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          autoCapitalize="words"
          autoCorrect={false}
        />
        {/* The chips below can only ever show six. This opens the full list,
            searchable — the difference matters once an account has dozens of
            merchants, which is the normal state after a few months of
            receipts. Hidden when there is nothing to browse yet. */}
        {allMerchants.length > 0 && (
          <TouchableOpacity
            style={compact ? styles.compactBrowse : styles.browseButton}
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('merchants.title')}
          >
            <Ionicons name="list" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      <MerchantPickerSheet
        visible={pickerOpen}
        merchants={allMerchants}
        onSelect={onChangeText}
        onClose={() => setPickerOpen(false)}
      />
      {suggesting && suggestions.length > 0 && (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {suggestions.map((m) => (
            <TouchableOpacity key={m} style={styles.chip} onPress={() => {
                onChangeText(m);
                if (compact) setSuggesting(false);
              }}>
              <Text style={styles.chipText} numberOfLines={1}>{m}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const createStyles = (theme: Theme) => ({
  container: { marginVertical: theme.spacing[2] },
  label: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[1.5],
  },
  inputRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  inputFlex: { flex: 1 },
  browseButton: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md + 2,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md + 2,
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[2.5],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  compactContainer: { flex: 1, minWidth: 0 },
  compactInput: {
    paddingVertical: theme.spacing[3],
    fontFamily: fontFamilies.medium,
    fontSize: 16,
    color: theme.colors.textPrimary,
    textAlign: 'right' as const,
  },
  compactBrowse: {
    width: 44,
    height: 44,
    marginRight: -theme.spacing[2],
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  chips: { gap: theme.spacing[2], paddingTop: theme.spacing[2] },
  chip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSecondary,
    maxWidth: 160,
  },
  chipText: { fontFamily: fontFamilies.regular, fontSize: 13, color: theme.colors.textSecondary },
});
