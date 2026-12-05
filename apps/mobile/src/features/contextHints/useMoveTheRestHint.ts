import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MerchantRuleReapplyPreview } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useCategoryStore } from '../../stores/categoryStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useMerchantRulesStore } from '../../stores/merchantRulesStore';
import { categoryLabel } from '../../utils/entityLabel';
import { getAccountEncryptionTier } from '../../services/encryptionHelper';
import {
  moveTheRestHint,
  moveTheRestLocal,
  moveTheRestLocalHint,
  moveTheRestText,
  ruleForMerchant,
  shouldOfferMoveTheRest,
  targetsCategory,
  type EditedExpenseIds,
} from './merchantHints';
import { selectHint } from './selectHint';
import { useHintSilence } from './useHintSilence';

export interface MoveTheRestSave {
  expense: EditedExpenseIds;
  previousCategoryId: string | null | undefined;
  newCategoryId: string | null | undefined;
  merchant: string | null | undefined;
  /** `expenseStore.updateExpense`'s promise: settles with the PATCH (`true` = accepted). */
  pushed: Promise<boolean>;
}

interface Saved extends MoveTheRestSave {
  accountId: string;
}

export interface MoveTheRestHintView {
  text: string;
  actionLabel: string;
  onDismiss: () => void;
}

/**
 * Waits before each attempt to see the learned rule: the server writes it fire-and-forget right
 * after the PATCH commits, so the first read after the PATCH response usually has it already.
 */
const RULE_POLL_DELAYS_MS = [0, 600, 1500];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * H7 for one expense detail. After a save that changed the category of an expense with a
 * merchant, the hint is decided ON THE DEVICE (`moveTheRestLocal`: other expenses of that merchant
 * still elsewhere, the edited one never counted) — no server call, so it does not depend on the
 * rule the server is still learning. Only the action talks to the server, in order: wait for this
 * save's PATCH, re-read the rules until the merchant's rule points at the new category, then ask
 * its re-apply preview once. Anything missing or an empty preview opens nothing.
 * A write hint: never offered to viewers, archived trips or the demo account, nor on an
 * encrypted account (`shouldOfferMoveTheRest`).
 */
export function useMoveTheRestHint(expenseId: string): {
  view: MoveTheRestHintView | null;
  afterSave: (save: MoveTheRestSave) => void;
  /** The action: resolves the preview to open, or `null` (open nothing). Hides the caption. */
  act: () => Promise<MerchantRuleReapplyPreview | null>;
  /** Hides the caption (entering edit mode). */
  consume: () => void;
  /** The re-apply the action opened went through: the hint is done for this merchant. */
  completed: () => void;
} {
  const { t } = useTranslation();
  const categories = useCategoryStore((s) => s.categories);
  const expenses = useExpenseStore((s) => s.expenses);
  const ledger = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();
  const [saved, setSaved] = useState<Saved | null>(null);
  const generation = useRef(0);
  const actedSubject = useRef<string | null>(null);

  // A new expense (or leaving this one) supersedes a save and an action in flight.
  useEffect(() => {
    generation.current += 1;
    setSaved(null);
    return () => {
      generation.current += 1;
    };
  }, [expenseId]);

  const afterSave = useCallback((save: MoveTheRestSave) => {
    const gen = ++generation.current;
    setSaved(null);
    const account = useAccountStore.getState();
    const accountId = account.currentAccountId;
    const ctx = { accountId, canEdit: account.canEdit() };
    // Cheap checks first (tier 0 stands in), so no tier lookup for a save that cannot ask.
    if (!accountId || !shouldOfferMoveTheRest(save, { ...ctx, encryptionTier: 0 })) return;
    // The tier lookup is cached (the save's own maybeEncrypt usually warmed it); offline it reads 0,
    // and the action then stops at the unpushed save anyway.
    void getAccountEncryptionTier(accountId)
      .then((encryptionTier) => {
        if (gen !== generation.current) return;
        if (useAccountStore.getState().currentAccountId !== accountId) return;
        if (shouldOfferMoveTheRest(save, { ...ctx, encryptionTier })) setSaved({ ...save, accountId });
      })
      .catch((e) => console.warn('Move-the-rest skipped: encryption tier unknown', e));
  }, []);

  const consume = useCallback(() => {
    generation.current += 1;
    setSaved(null);
  }, []);

  // Live: decided from the store's rows, so the caption goes when the rest has been moved anyway.
  const local = useMemo(
    () => (saved ? moveTheRestLocal(expenses, saved, categories) : null),
    [saved, expenses, categories],
  );

  const act = useCallback(async (): Promise<MerchantRuleReapplyPreview | null> => {
    const s = saved;
    const subject = local?.subject ?? null;
    const gen = ++generation.current;
    setSaved(null);
    if (!s || !subject) return null;
    actedSubject.current = subject;
    const stale = () =>
      gen !== generation.current || useAccountStore.getState().currentAccountId !== s.accountId;
    const newCategoryId = s.newCategoryId as string;

    if (!(await s.pushed)) {
      console.warn('Move-the-rest skipped: the category change has not reached the server yet (offline?)');
      return null;
    }
    let ruleId: string | null = null;
    for (const delay of RULE_POLL_DELAYS_MS) {
      if (delay > 0) await wait(delay);
      if (stale()) return null;
      await useMerchantRulesStore.getState().loadRules();
      const rule = ruleForMerchant(useMerchantRulesStore.getState().rules, s.merchant ?? '');
      if (rule && targetsCategory(rule.categoryId, newCategoryId, useCategoryStore.getState().categories)) {
        ruleId = rule.id;
        break;
      }
    }
    if (!ruleId) {
      console.warn('Move-the-rest skipped: the merchant rule has not been updated yet');
      return null;
    }
    let preview: MerchantRuleReapplyPreview;
    try {
      preview = await useMerchantRulesStore.getState().previewReapply(ruleId);
    } catch (e) {
      console.warn('Move-the-rest preview skipped (offline?):', e);
      return null;
    }
    if (stale()) return null;
    if (!targetsCategory(preview.targetCategoryId, newCategoryId, useCategoryStore.getState().categories)) return null;
    return moveTheRestHint(preview) ? preview : null;
  }, [saved, local]);

  const completed = useCallback(() => {
    const subject = actedSubject.current;
    if (subject) useContextHintStore.getState().dismiss('moveTheRest', subject);
  }, []);

  const view = useMemo(() => {
    const candidate = moveTheRestLocalHint(local);
    if (!local || !candidate || !selectHint([candidate], ledger, silence)) return null;
    const subject = local.subject;
    return {
      text: moveTheRestText(local, categories, t, categoryLabel),
      actionLabel: t('contextHints.moveTheRestAction'),
      onDismiss: () => {
        useContextHintStore.getState().dismiss('moveTheRest', subject);
        setSaved(null);
      },
    };
  }, [local, ledger, silence, categories, t]);

  return { view, afterSave, act, consume, completed };
}
