import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { BudgetSuggestionsResponse } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { api } from '@/services/api';
import { useBudgetStore } from '@/stores/budgetStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useAuthStore } from '@/stores/authStore';
import { parseAmountExpression } from '@/utils/amount';
import { Button } from '@/components/shared/Button';
import { isDesktopWeb } from '@/components/webLayout.constants';
import {
  buildSuggestionRows,
  selectBudgetsToCreate,
  type SuggestionRow,
} from '@/features/budgets/budgetSuggestions';

/**
 * "Suggest budgets from my history" (budget-from-spending-history). Renders nothing until the
 * server says the account has two months of data and at least one category to propose; the
 * preview is one sheet for phone and desktop (a centred card at >= 1024). Confirm creates
 * ordinary monthly single-category budgets through `budgetStore.addBudget` — no new write path.
 * Contract: docs/contracts/budget-suggestions.md.
 */
export function BudgetSuggestionsEntry() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [data, setData] = useState<BudgetSuggestionsResponse | null>(null);
  const [open, setOpen] = useState(false);
  // Categories budgeted from this sheet: hidden at once, since the server may not have the new
  // budgets yet when we refetch (offline-first write), and a second confirm would duplicate them.
  const [created, setCreated] = useState<ReadonlySet<string>>(new Set());
  const getCategoryById = useCategoryStore((s) => s.getCategoryById);

  const load = useCallback(() => {
    let alive = true;
    api
      .getBudgetSuggestions()
      .then((res) => alive && setData(res))
      // Offline or failed: the entry simply does not appear.
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  const rows = data?.eligible
    ? buildSuggestionRows(data.suggestions, (id) => !!getCategoryById(id)).filter(
        (r) => !created.has(r.categoryId),
      )
    : [];
  if (!data || rows.length === 0) return null;

  return (
    <>
      <Button
        label={t('budgetSuggest.cta')}
        icon="sparkles-outline"
        variant="secondary"
        onPress={() => setOpen(true)}
        style={styles.cta}
      />
      {open && (
        <BudgetSuggestionsSheet
          currencyCode={data.currencyCode}
          initialRows={rows}
          onClose={() => setOpen(false)}
          onConfirmed={(ids) => {
            setCreated((prev) => new Set([...prev, ...ids]));
            setOpen(false);
            load();
          }}
        />
      )}
    </>
  );
}

function BudgetSuggestionsSheet({
  currencyCode,
  initialRows,
  onClose,
  onConfirmed,
}: {
  currencyCode: string;
  initialRows: SuggestionRow[];
  onClose: () => void;
  onConfirmed: (categoryIds: string[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { width } = useWindowDimensions();
  const desktop = isDesktopWeb(width);
  const userId = useAuthStore((s) => s.user?.id) || '';
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState(initialRows);
  const confirmedRef = useRef(false);

  const toCreate = selectBudgetsToCreate(rows, parseAmountExpression);

  const patch = useCallback(
    (id: string, p: Partial<SuggestionRow>) =>
      setRows((prev) => prev.map((r) => (r.categoryId === id ? { ...r, ...p } : r))),
    [],
  );

  const confirm = () => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    const now = new Date();
    for (const b of toCreate) {
      useBudgetStore.getState().addBudget({
        userId,
        name: b.categoryName,
        amount: b.amount,
        currencyCode: currencyCode as any,
        period: 'monthly',
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
        categoryAllocations: [
          {
            id: '',
            budgetId: '',
            categoryId: b.categoryId,
            amount: b.amount,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
            syncVersion: 0,
          },
        ],
      } as any);
    }
    onConfirmed(toCreate.map((b) => b.categoryId));
  };

  return (
    <Modal visible transparent animationType={desktop ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={[styles.scrim, desktop && styles.scrimDesktop]}>
        <View
          style={[
            styles.panel,
            desktop && styles.panelDesktop,
            { paddingBottom: theme.spacing[4] + insets.bottom },
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t('budgetSuggest.title')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('expensesDesktop.dialogClose')}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          <Text style={styles.hint}>{t('budgetSuggest.hint', { currency: currencyCode })}</Text>
          <ScrollView style={styles.list}>
            {rows.map((r) => (
              <View key={r.categoryId} style={styles.row}>
                <Pressable
                  onPress={() => patch(r.categoryId, { checked: !r.checked })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: r.checked }}
                  accessibilityLabel={r.categoryName}
                  style={styles.rowLabel}
                >
                  <Ionicons
                    name={r.checked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={r.checked ? theme.colors.primary : theme.colors.textDisabled}
                  />
                  <Text style={styles.rowName} numberOfLines={1}>
                    {r.categoryName}
                  </Text>
                </Pressable>
                <TextInput
                  style={styles.input}
                  value={r.text}
                  onChangeText={(text) => patch(r.categoryId, { text })}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t('budgetSuggest.amountFor', { name: r.categoryName })}
                />
              </View>
            ))}
          </ScrollView>
          <Text style={styles.total}>
            {t('budgetSuggest.total', {
              count: toCreate.length,
              amount: formatCurrency(
                toCreate.reduce((sum, b) => sum + b.amount, 0),
                currencyCode,
              ),
            })}
          </Text>
          <Button
            label={t('budgetSuggest.confirm')}
            onPress={confirm}
            disabled={toCreate.length === 0}
          />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  cta: { marginTop: theme.spacing[3], alignSelf: 'center' as const },
  scrim: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: 'flex-end' as const },
  scrimDesktop: { justifyContent: 'center' as const, alignItems: 'center' as const },
  panel: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    maxHeight: '85%' as const,
    gap: theme.spacing[3],
  },
  panelDesktop: {
    width: '90%' as const,
    maxWidth: 560,
    borderRadius: theme.borderRadius.xl,
  },
  header: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary, flex: 1 },
  hint: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  list: { flexGrow: 0 },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[2],
    gap: theme.spacing[3],
  },
  rowLabel: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2], flex: 1 },
  rowName: { ...theme.textStyles.body, color: theme.colors.textPrimary, flex: 1 },
  input: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.divider,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    minWidth: 96,
    textAlign: 'right' as const,
  },
  total: { ...theme.textStyles.body, color: theme.colors.textSecondary, textAlign: 'center' as const },
});
