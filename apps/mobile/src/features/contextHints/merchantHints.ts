import type { Category, Expense, MerchantRuleReapplyPreview } from '@budget/shared-types';
import type { MerchantGroup } from '../../utils/merchant';
import type { HintCandidate } from './hintTypes';
import { isDemoAccountId } from '../demo/demoAccount';

/**
 * H6 — "these merchant names look like one shop → merge" (in the merchant filter) and
 * H7 — "other expenses of this merchant are still under the old category → move them too"
 * (after a manual recategorise on the expense detail). Pure: no React, no stores, no i18n instance.
 */

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/** The rules store's key for a merchant (`merchant-category-rules.md`). */
function normalizeMerchant(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * The first variant group (groups come sorted by size) that contains a merchant the user picked
 * in the filter and whose fingerprint was not dismissed — the SAME dismissals the Merchants
 * settings banners use, so a suggestion dismissed in one place never comes back in the other.
 */
export function merchantVariantGroup(
  groups: readonly MerchantGroup[],
  picked: readonly string[],
  dismissedFp: ReadonlySet<string>,
): MerchantGroup | null {
  const wanted = new Set(picked.map(normalizeMerchant).filter((m) => m.length > 0));
  if (wanted.size === 0) return null;
  for (const g of groups) {
    if (dismissedFp.has(g.fingerprint)) continue;
    if (g.members.length < 2) continue;
    if (g.members.some((m) => wanted.has(normalizeMerchant(m)))) return g;
  }
  return null;
}

/** H6 candidate. A write hint: the merge renames expenses. Subject = the brand fingerprint. */
export function merchantVariantHint(
  groups: readonly MerchantGroup[],
  picked: readonly string[],
  dismissedFp: ReadonlySet<string>,
): HintCandidate | null {
  const g = merchantVariantGroup(groups, picked, dismissedFp);
  return g ? { id: 'merchantVariants', slot: 'merchantFilter', subject: g.fingerprint, write: true } : null;
}

/**
 * The filter's picked merchants after a merge: a picked name the merge folded away becomes the
 * merge target, so the filter keeps showing that shop instead of matching nothing. De-duplicated
 * case-insensitively, first occurrence wins.
 */
export function replaceMergedMerchants(
  picked: readonly string[],
  sources: readonly string[],
  target: string,
): string[] {
  const merged = new Set(sources.map(normalizeMerchant));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of picked) {
    const next = merged.has(normalizeMerchant(m)) ? target : m;
    const key = normalizeMerchant(next);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(next);
  }
  return out;
}

/** How many variant names the sentence spells out; the merge sheet still takes every member. */
const MAX_NAMED_VARIANTS = 3;

/** "A and B look like one shop" / "A, B and C look like one shop" — names, never a count. */
export function merchantVariantsText(g: MerchantGroup, t: Translate): string {
  const names = g.members.slice(0, MAX_NAMED_VARIANTS);
  const last = names[names.length - 1] ?? '';
  const joined =
    names.length < 2
      ? last
      : t('contextHints.merchantPair', { first: names.slice(0, -1).join(', '), second: last });
  return t('contextHints.merchantVariants', { names: joined });
}

/** The learned rule for a merchant, by the store's key; `null` for a blank merchant or no rule. */
export function ruleForMerchant<R extends { merchantNormalized: string }>(
  rules: readonly R[],
  merchant: string,
): R | null {
  const key = normalizeMerchant(merchant);
  if (!key) return null;
  return rules.find((r) => r.merchantNormalized === key) ?? null;
}

/** A save is worth one preview call only when it changed the category of an expense with a merchant. */
export function shouldAskMoveTheRest(save: {
  previousCategoryId: string | null | undefined;
  newCategoryId: string | null | undefined;
  merchant: string | null | undefined;
}): boolean {
  if (!save.newCategoryId) return false;
  if (save.newCategoryId === (save.previousCategoryId ?? '')) return false;
  return normalizeMerchant(save.merchant ?? '').length > 0;
}

/**
 * The H7 decision at save time. A write hint, so never for viewers, archived trips (`canEdit`) or
 * the demo account. Never on an encrypted account either (tier >= 1): `merchant` is a tier-1
 * encrypted field, so the server learns its merchant rule from ciphertext and the action could
 * never find a rule for the plaintext merchant — the caption would show and its tap do nothing.
 */
export function shouldOfferMoveTheRest(
  save: Parameters<typeof shouldAskMoveTheRest>[0],
  ctx: { accountId: string | null | undefined; canEdit: boolean; encryptionTier: number },
): boolean {
  if (!shouldAskMoveTheRest(save)) return false;
  if (!ctx.accountId || isDemoAccountId(ctx.accountId) || !ctx.canEdit) return false;
  return ctx.encryptionTier < 1;
}

/** The live local category a server id names: its own id, or a device row carrying it as clientId. */
function resolveLive(id: string, live: readonly Category[]): Category | null {
  return live.find((c) => !c.isDeleted && (c.id === id || c.clientId === id)) ?? null;
}

/** The live local id a category id names (its own id or a clientId), else the id unchanged. */
function canonicalCategoryId(id: string, live: readonly Category[]): string {
  return resolveLive(id, live)?.id ?? id;
}

/**
 * Whether a server category id (a rule's, a preview's target) is the category the user just
 * picked. The server learns the rule fire-and-forget after the PATCH, so until then the rule still
 * points at the OLD category — re-applying it then would move the rest the wrong way.
 */
export function targetsCategory(serverCategoryId: string, newCategoryId: string, live: readonly Category[]): boolean {
  return canonicalCategoryId(serverCategoryId, live) === canonicalCategoryId(newCategoryId, live);
}

/** The edited expense's ids: a row matching any of them is that same expense. */
export interface EditedExpenseIds {
  id: string;
  serverId?: string | null;
  clientId?: string | null;
}

/** What the device decided right after the save (no server call). */
export interface MoveTheRestLocal {
  /** The dismissal subject: the merchant-rule key (`trim().toLowerCase()`). */
  subject: string;
  /** The merchant as the user wrote it. */
  merchant: string;
  /** The (live local) category the rest still sits in, named in the sentence. */
  categoryId: string;
}

/**
 * H7, decided locally from the expense store: OTHER expenses of the same merchant (the rule key)
 * whose category is not the one just picked. The edited expense never counts, by any of its ids;
 * rows the server's re-apply would never move (deleted, planned, debt, split receivable,
 * uncategorised) do not count either. Independent of the rule, which may not have landed yet.
 */
export function moveTheRestLocal(
  expenses: readonly Expense[],
  save: {
    expense: EditedExpenseIds;
    previousCategoryId: string | null | undefined;
    newCategoryId: string | null | undefined;
    merchant: string | null | undefined;
  },
  live: readonly Category[],
): MoveTheRestLocal | null {
  if (!shouldAskMoveTheRest(save)) return null;
  const key = normalizeMerchant(save.merchant ?? '');
  const target = canonicalCategoryId(save.newCategoryId as string, live);
  const edited = new Set(
    [save.expense.id, save.expense.serverId, save.expense.clientId].filter((x): x is string => !!x),
  );
  const counts = new Map<string, number>();
  for (const e of expenses) {
    if (e.isDeleted || e.isPlanned || e.isDebt || e.isSplitReceivable) continue;
    if (!e.categoryId) continue;
    if ([e.id, e.serverId, e.clientId].some((id) => !!id && edited.has(id))) continue;
    if (normalizeMerchant(e.merchant ?? '') !== key) continue;
    const c = canonicalCategoryId(e.categoryId, live);
    if (c === target) continue;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  const previous = save.previousCategoryId ? canonicalCategoryId(save.previousCategoryId, live) : null;
  const categoryId =
    previous && counts.has(previous) ? previous : [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return { subject: key, merchant: (save.merchant ?? '').trim(), categoryId };
}

/** The H7 candidate shown on the detail. Subject = the merchant-rule key. */
export function moveTheRestLocalHint(local: MoveTheRestLocal | null): HintCandidate | null {
  return local ? { id: 'moveTheRest', slot: 'expenseDetail', subject: local.subject, write: true } : null;
}

/** "Other {{merchant}} expenses are still under {{category}}. Move them too?" — names, no count. */
export function moveTheRestText(
  local: MoveTheRestLocal,
  live: readonly Category[],
  t: Translate,
  label: (c: Category) => string,
): string {
  const c = resolveLive(local.categoryId, live);
  return t('contextHints.moveTheRest', { merchant: local.merchant, category: c ? label(c) : t('common.uncategorized') });
}

/**
 * The gate before the re-apply sheet opens on a preview: `null` when there is no preview (no
 * learned rule yet, a failed call) or nothing left to move — never an empty modal (Review Focus 5).
 */
export function moveTheRestHint(preview: MerchantRuleReapplyPreview | null): HintCandidate | null {
  if (!preview || preview.totalCount <= 0 || preview.groups.length === 0) return null;
  return { id: 'moveTheRest', slot: 'expenseDetail', subject: preview.ruleId, write: true };
}
