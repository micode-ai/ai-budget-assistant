/**
 * Which catalog entries the current user may see. Pure: the caller builds the context from
 * `accountStore` (canEdit, account type, account count), `Platform.OS` and the feature-flag probes.
 * A hidden feature is hidden from the tiles AND from search.
 */
import { FEATURE_REGISTRY, type FeatureCondition, type FeatureEntry } from './featureRegistry';

export interface FeatureContext {
  canEdit: boolean;
  accountType: 'personal' | 'business' | 'shared' | 'investment' | 'trip';
  accountCount: number;
  platform: 'ios' | 'android' | 'web';
  /** A flag counts as on only when its probe answered `true`; unknown/offline = off. */
  flags: { inboundMail?: boolean; publicApi?: boolean };
}

/** Exported for the "For you" rules, whose condition triggers use the catalog's own meaning. */
export function holds(cond: FeatureCondition, ctx: FeatureContext): boolean {
  if (typeof cond !== 'string') return ctx.flags[cond.flag] === true;
  switch (cond) {
    case 'canEdit':
      return ctx.canEdit;
    case 'sharedAccount':
      return ctx.accountType !== 'personal';
    case 'investmentAccount':
      return ctx.accountType === 'investment';
    case 'multipleAccounts':
      return ctx.accountCount >= 2;
    case 'android':
      return ctx.platform === 'android';
  }
}

export function isFeatureVisible(entry: FeatureEntry, ctx: FeatureContext): boolean {
  return (entry.when ?? []).every((c) => holds(c, ctx));
}

export function visibleFeatures(ctx: FeatureContext): FeatureEntry[] {
  return FEATURE_REGISTRY.filter((e) => isFeatureVisible(e, ctx));
}
