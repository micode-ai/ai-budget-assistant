import { pickableCategories } from '../categories/categoryArchive';
import { useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Category } from '@budget/shared-types';
import { getIntlLocale } from '../../i18n';
import { useAccountStore } from '../../stores/accountStore';
import { useCategoryStore } from '../../stores/categoryStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useHydrationStore } from '../../stores/hydrateTransactions';
import { useIncomeStore } from '../../stores/incomeStore';
import { selectHint } from './selectHint';
import {
  completeUnusedCategoryMerge,
  liveUnusedCategories,
  recentCategoryUse,
  sinceMonthName,
  unusedCategoryHints,
  unusedCategoryText,
} from './unusedCategoryHint';
import { transactionsReadyFor } from './transactionsReady';
import { invalidateContextHints, useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

/** What Categories settings needs to draw H11 under one row. */
export interface UnusedCategoryHintView {
  /** The row (local category id) the caption goes under. */
  anchorId: string;
  category: Category;
  text: string;
  actionLabel: string;
  onDismiss: () => void;
}

/**
 * H11 for Categories settings: the first live, non-dismissed unused category in the screen's list
 * order. The surface owns the merge sheet (source prefilled); `onMerged` dismisses the merged
 * category's hint and asks for the hints again.
 *
 * @param rowOrder local category ids in the order the screen lists them.
 * @param suppressed another slot on the screen draws its hint (H4 wins) — this one stays hidden.
 */
export function useUnusedCategoryHint(
  rowOrder: readonly string[],
  suppressed: boolean,
): { view: UnusedCategoryHintView | null; onMerged: (source: Category) => void } {
  const { t } = useTranslation();
  const { data } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const allCategories = useCategoryStore((s) => s.categories);
  const categories = useMemo(() => pickableCategories(allCategories), [allCategories]);
  const expenses = useExpenseStore((s) => s.expenses);
  const incomes = useIncomeStore((s) => s.incomes);
  const expensePullAccountId = useExpenseStore((s) => s.lastPullAccountId);
  const incomePullAccountId = useIncomeStore((s) => s.lastPullAccountId);
  const hydratedAccountId = useHydrationStore((s) => s.hydratedAccountId);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  const picked = useMemo(() => {
    // The store must hold THIS account's rows, or "used recently" filters nothing and the hint
    // would rest on a possibly stale server answer.
    const ready = transactionsReadyFor({
      web: Platform.OS === 'web',
      accountId,
      hydratedAccountId,
      expensePullAccountId,
      incomePullAccountId,
    });
    if (!ready) return null;
    const recent = recentCategoryUse(expenses, incomes, new Date());
    const live = liveUnusedCategories(data, accountId, categories, recent);
    const index = (id: string) => {
      const i = rowOrder.indexOf(id);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    // Only categories on screen, in list order: the caption sits under the first one.
    const onScreen = live.filter((u) => rowOrder.includes(u.category.id));
    onScreen.sort((a, b) => index(a.category.id) - index(b.category.id));
    const hint = selectHint(unusedCategoryHints(onScreen), dismissed, silence);
    return hint ? onScreen.find((u) => u.category.id === hint.subject) ?? null : null;
  }, [
    data,
    accountId,
    categories,
    expenses,
    incomes,
    hydratedAccountId,
    expensePullAccountId,
    incomePullAccountId,
    rowOrder,
    dismissed,
    silence,
  ]);

  const subject = picked?.category.id ?? null;
  const onDismiss = useCallback(() => {
    if (subject) useContextHintStore.getState().dismiss('unusedCategory', subject);
  }, [subject]);

  const onMerged = useCallback((source: Category) => {
    completeUnusedCategoryMerge(source.id, {
      dismiss: useContextHintStore.getState().dismiss,
      invalidate: invalidateContextHints,
    });
  }, []);

  const text = picked
    ? unusedCategoryText(picked, new Date(), t, (d) => sinceMonthName(d, getIntlLocale()))
    : '';
  const actionLabel = t('contextHints.mergeAction');
  const view = useMemo(
    () =>
      picked && !suppressed
        ? { anchorId: picked.category.id, category: picked.category, text, actionLabel, onDismiss }
        : null,
    [picked, suppressed, text, actionLabel, onDismiss],
  );
  return { view, onMerged };
}
