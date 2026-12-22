import { pickableCategories } from '../categories/categoryArchive';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useCategoryStore } from '../../stores/categoryStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { categoryLabel } from '../../utils/entityLabel';
import type { HintSlot } from './hintTypes';
import { selectHint } from './selectHint';
import {
  completeSimilarCategoriesMerge,
  liveSimilarPairs,
  similarCategoriesHintText,
  similarPairAnchor,
  similarPairsFor,
  type LiveSimilarPair,
} from './similarCategoriesHint';
import { invalidateContextHints, useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

/** What a surface needs to draw H4. */
export interface SimilarCategoriesHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
  /**
   * The row the caption goes under (the later row of the pair) when the surface passed its rows;
   * `null` on a surface that shows it above its list.
   */
  anchorId: string | null;
}

/** Props for the `CategoryMergeSheet` the surface mounts (hidden while `source` is null). */
export interface SimilarCategoriesMergeSheetProps {
  source: Category | null;
  target: Category | null;
  onClose: () => void;
  onMerged: () => void;
}

export interface SimilarCategoriesHintOptions {
  slot: HintSlot;
  /**
   * The category row ids the surface draws right now (a breakdown list). When given, only a pair
   * with BOTH categories among them is offered. Omit on a surface that lists every category.
   */
  rowIds?: readonly (string | null | undefined)[];
  anomalyVisible?: boolean;
}

/**
 * H4 for one surface: picks the first live, on-screen, non-dismissed pair, and owns the merge
 * sheet it opens (source and target preselected). The merge itself is the existing confirm flow;
 * on its success path the subject is dismissed and the hints are asked for again.
 */
export function useSimilarCategoriesHint({ slot, rowIds, anomalyVisible }: SimilarCategoriesHintOptions): {
  view: SimilarCategoriesHintView | null;
  mergeSheet: SimilarCategoriesMergeSheetProps;
} {
  const { t } = useTranslation();
  const { data } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const allCategories = useCategoryStore((s) => s.categories);
  const categories = useMemo(() => pickableCategories(allCategories), [allCategories]);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence({ anomalyVisible });

  const [open, setOpen] = useState<LiveSimilarPair | null>(null);

  const picked = useMemo(() => {
    const live = liveSimilarPairs(similarPairsFor(data, accountId), categories);
    const shown = rowIds
      ? live
          .map((p) => ({ p, anchorId: similarPairAnchor(p, rowIds) }))
          .filter((x): x is { p: LiveSimilarPair; anchorId: string } => x.anchorId !== null)
      : live.map((p) => ({ p, anchorId: null as string | null }));
    const hint = selectHint(
      shown.map(({ p }) => ({ id: 'similarCategories' as const, slot, subject: p.subject, write: true })),
      dismissed,
      silence,
    );
    return hint ? shown.find(({ p }) => p.subject === hint.subject) ?? null : null;
  }, [data, accountId, categories, rowIds, slot, dismissed, silence]);

  const subject = picked?.p.subject ?? null;
  const onDismiss = useCallback(() => {
    if (subject) useContextHintStore.getState().dismiss('similarCategories', subject);
  }, [subject]);
  const pair = picked?.p ?? null;
  const onAction = useCallback(() => {
    if (pair) setOpen(pair);
  }, [pair]);

  const onClose = useCallback(() => setOpen(null), []);
  const openSubject = open?.subject ?? null;
  const onMerged = useCallback(() => {
    if (!openSubject) return;
    completeSimilarCategoriesMerge(openSubject, {
      dismiss: useContextHintStore.getState().dismiss,
      invalidate: invalidateContextHints,
    });
  }, [openSubject]);

  const text = pair ? similarCategoriesHintText(pair, t, categoryLabel) : '';
  const actionLabel = t('contextHints.mergeAction');
  const anchorId = picked?.anchorId ?? null;
  const view = useMemo(
    () => (pair ? { text, actionLabel, onAction, onDismiss, anchorId } : null),
    [pair, text, actionLabel, onAction, onDismiss, anchorId],
  );
  const mergeSheet = useMemo(
    () => ({ source: open?.source ?? null, target: open?.target ?? null, onClose, onMerged }),
    [open, onClose, onMerged],
  );
  return { view, mergeSheet };
}
