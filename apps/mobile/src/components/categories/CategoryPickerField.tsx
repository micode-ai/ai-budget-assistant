import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { readableOn } from '@/theme/deriveAccent';
import { useCategoryStore } from '@/stores/categoryStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CreateCategoryModal } from '@/components/CreateCategoryModal';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { pickFrequentCategoryIds } from '@/features/categories/frequentCategories';
import { CategoryPickerSheet } from './CategoryPickerSheet';

interface Props {
  type: 'expense' | 'income';
  /** Category id, or '' for none. */
  value: string;
  onChange: (id: string) => void;
  label?: string;
  /** Tapping the selected chip clears it (the old grid did). Default true. */
  clearable?: boolean;
  /** Offer "New category" (the edit cards never did). Default true. */
  allowCreate?: boolean;
}

/**
 * The category field of every expense/income form (ABA-947): one row of the
 * most-used categories plus "All…" (searchable, grouped). Replaces the
 * copied 31%-chip grids.
 */
export function CategoryPickerField({
  type,
  value,
  onChange,
  label,
  clearable = true,
  allowCreate = true,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { width } = useWindowDimensions();
  const desktop = isDesktopWeb(width);

  const categories = useCategoryStore((s) => s.categories);
  const transactions = useExpenseStore((s) => (type === 'expense' ? s.expenses : EMPTY));
  const incomes = useIncomeStore((s) => (type === 'income' ? s.incomes : EMPTY));
  const [showAll, setShowAll] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const ofType = useMemo(
    () => categories.filter((c) => c.type === type && !c.isDeleted),
    [categories, type],
  );

  const ids = useMemo(
    () =>
      pickFrequentCategoryIds(
        ofType,
        type === 'expense' ? transactions : incomes,
        value,
      ),
    [ofType, transactions, incomes, type, value],
  );
  const byId = useMemo(() => new Map(ofType.map((c) => [c.id, c])), [ofType]);
  const chips = ids.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);

  const pick = (id: string) => onChange(clearable && id === value ? '' : id);

  const row = (
    <>
      {chips.map((cat) => {
        const selected = cat.id === value;
        const color = cat.color || theme.colors.primary;
        const ink = selected ? readableOn(color) : theme.colors.textPrimary;
        return (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.chip,
              selected
                ? { backgroundColor: color, borderColor: color }
                : { borderColor: softBorder(color) },
            ]}
            onPress={() => pick(cat.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <CategoryIcon icon={cat.icon} size={16} color={selected ? ink : color} />
            <Text
              style={[styles.chipText, { color: ink }, selected && styles.chipTextSelected]}
              numberOfLines={1}
            >
              {getCategoryDisplayName(cat, t)}
            </Text>
          </TouchableOpacity>
        );
      })}
      <TouchableOpacity
        style={[styles.chip, styles.allChip]}
        onPress={() => setShowAll(true)}
        accessibilityRole="button"
      >
        <Ionicons name="apps-outline" size={16} color={theme.colors.primary} />
        <Text style={[styles.chipText, { color: theme.colors.primary }]} numberOfLines={1}>
          {t('categoryPicker.all')}
        </Text>
      </TouchableOpacity>
    </>
  );

  return (
    <View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {desktop ? (
        <View style={styles.wrapRow}>{row}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollRow}
        >
          {row}
        </ScrollView>
      )}

      <CategoryPickerSheet
        visible={showAll}
        categories={ofType}
        selectedId={value}
        onSelect={(id) => {
          setShowAll(false);
          onChange(id);
        }}
        onClose={() => setShowAll(false)}
        onCreateNew={
          allowCreate
            ? () => {
                setShowAll(false);
                setShowCreate(true);
              }
            : undefined
        }
      />
      {allowCreate && (
        <CreateCategoryModal
          visible={showCreate}
          type={type}
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            setShowCreate(false);
            onChange(id);
          }}
        />
      )}
    </View>
  );
}

const EMPTY: never[] = [];

function softBorder(hex: string): string {
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}66` : hex;
}

const createStyles = (theme: Theme) => ({
  label: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  scrollRow: { flexDirection: 'row' as const, gap: theme.spacing[2], paddingRight: theme.spacing[2] },
  wrapRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1.5,
    backgroundColor: theme.colors.surface,
  },
  allChip: { borderStyle: 'dashed' as const, borderColor: theme.colors.primary },
  chipText: { fontFamily: fontFamilies.regular, fontSize: 13 },
  chipTextSelected: { fontFamily: fontFamilies.semiBold },
});
