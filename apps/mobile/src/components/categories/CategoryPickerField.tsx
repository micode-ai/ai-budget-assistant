import React, { useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { readableOn } from '@/theme/deriveAccent';
import { useCategoryStore } from '@/stores/categoryStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { FormRow } from '@/components/shared/FormRow';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CreateCategoryModal } from '@/components/CreateCategoryModal';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import {
  pickFrequentCategoryIds,
  splitPickerRows,
  topUpRow,
  withSelectedCategory,
} from '@/features/categories/frequentCategories';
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
  /** One form row (label, chosen category, chevron) that opens the full list, instead of the chips. */
  asRow?: boolean;
}

/**
 * The category field of every expense/income form (ABA-947): the
 * most-used categories (two scrolling rows on a phone) plus "All…" (searchable, grouped). Replaces the
 * copied 31%-chip grids.
 */
export function CategoryPickerField({
  type,
  value,
  onChange,
  label,
  clearable = true,
  allowCreate = true,
  asRow = false,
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
    () => pickableCategories(categories, [value]).filter((c) => c.type === type),
    [categories, type, value],
  );

  // The row's order is decided ONCE per mounted form, as soon as categories
  // are there, and then frozen (ABA-969). A brand-new user's first save would
  // otherwise re-rank too, so an empty history freezes as well. Saving an expense adds
  // it to the store while this form is still mounted (the screen is popping);
  // re-ranking then MOVED keyed chips inside the horizontal ScrollView, and
  // Fabric on Android crashed the app natively ("The specified child already
  // has a parent", ReactClippingViewManager.addView) — every save into a
  // young category whose rank the new row changed.
  const history = type === 'expense' ? transactions : incomes;
  // A frozen id can stop being live: the first pull of a session folds a
  // device-id twin into the server's row and tombstones seeds, so every id the
  // row froze on can be replaced under it. Dropping them without refilling left
  // an empty row — the form offered no category at all, only "All…". The dead
  // ids go and fresh ones are APPENDED; a surviving chip never moves.
  const liveIds = useMemo(() => new Set(ofType.map((c) => c.id)), [ofType]);
  const frozenRow = useRef<string[] | null>(null);
  const ranked = useMemo(() => {
    const frozen = frozenRow.current;
    if (frozen && frozen.every((id) => liveIds.has(id))) return frozen;
    const fresh = pickFrequentCategoryIds(ofType, history, '');
    const next = frozen ? topUpRow(frozen, liveIds, fresh) : fresh;
    if (ofType.length > 0) frozenRow.current = next;
    return next;
  }, [ofType, history, liveIds]);
  const ids = useMemo(
    () => withSelectedCategory(ranked, liveIds, value),
    [ranked, liveIds, value],
  );
  const byId = useMemo(() => new Map(ofType.map((c) => [c.id, c])), [ofType]);
  const chips = ids.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);

  const current = byId.get(value);
  const pick = (id: string) => onChange(clearable && id === value ? '' : id);

  // "All…" comes FIRST: at the end it sat past the right edge of the horizontal row, and when the
  // visible chips happened to end flush with the edge nothing hinted at more — users read two chips
  // as the whole category list and reported categories missing.
  const allChip = (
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
  );
  const renderChip = (cat: (typeof chips)[number]) => {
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
  };
  const [top, bottom] = splitPickerRows(chips.map((c) => c.id), ranked);
  const inRow = (rowIds: string[]) => chips.filter((c) => rowIds.includes(c.id)).map(renderChip);

  return (
    <View>
      {label && !asRow ? <Text style={styles.label}>{label}</Text> : null}
      {asRow ? (
        <FormRow icon="grid-outline" label={label ?? t('expenseDetail.category')} onPress={() => setShowAll(true)} isLast>
          <View style={styles.rowValue}>
            {current && <CategoryIcon icon={current.icon} size={16} color={current.color || theme.colors.primary} />}
            <Text style={[styles.rowText, !current && styles.rowTextEmpty]} numberOfLines={1}>
              {current ? getCategoryDisplayName(current, t) : t('common.uncategorized')}
            </Text>
          </View>
        </FormRow>
      ) : desktop ? (
        <View style={styles.wrapRow}>
          {allChip}
          {chips.map(renderChip)}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollRow}
        >
          <View style={styles.row}>
            {allChip}
            {inRow(top)}
          </View>
          {bottom.length > 0 && <View style={styles.row}>{inRow(bottom)}</View>}
        </ScrollView>
      )}

      <CategoryPickerSheet
        visible={showAll}
        categories={ofType}
        selectedId={value}
        onSelect={(id) => {
          setShowAll(false);
          // The row has no chip to tap off, so choosing the current category again clears it.
          if (asRow) pick(id);
          else onChange(id);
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
  rowValue: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing[1.5],
  },
  rowText: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flexShrink: 1 },
  rowTextEmpty: { color: theme.colors.textSecondary },
  // Two rows: one showed about two categories on a phone (ABA-1056).
  scrollRow: { flexDirection: 'column' as const, gap: theme.spacing[2], paddingRight: theme.spacing[2] },
  row: { flexDirection: 'row' as const, gap: theme.spacing[2] },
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
