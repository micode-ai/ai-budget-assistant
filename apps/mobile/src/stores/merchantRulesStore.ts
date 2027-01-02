import { create } from 'zustand';
import { api } from '@/services/api';
import { endListLoad, startListLoad } from '@/features/loading/listLoads';
import { useAccountStore } from './accountStore';
import type { MerchantCategoryRule, MerchantRuleReapplyPreview } from '@budget/shared-types';

interface MerchantRulesState {
  rules: MerchantCategoryRule[];
  isLoaded: boolean;
  loadRules: () => Promise<void>;
  getRuleForMerchant: (merchant: string) => string | null;
  deleteRule: (id: string) => Promise<void>;
  /** Read-only fetch — the caller (the reapply sheet) holds the preview in its
   *  own local state, same as every other modal-with-a-fetch in this screen. */
  previewReapply: (ruleId: string) => Promise<MerchantRuleReapplyPreview>;
  /** Moves expenses server-side; does NOT mutate `rules` (the rule itself is
   *  unchanged — only expenses moved). Returns the count of updated expenses. */
  reapplyRule: (ruleId: string, categoryIds: string[]) => Promise<number>;
  /**
   * Cleared by `accountStore` whenever the active account changes. Resetting
   * `isLoaded` is the load-bearing half: it is a lazy-load guard read by the
   * merchants screen and by `notificationCapture/captureService`, so leaving
   * it set would mean nothing ever re-fetches and the previous account's
   * merchant -> category rules keep being applied under the new one.
   */
  reset: () => void;
}

export const useMerchantRulesStore = create<MerchantRulesState>((set, get) => ({
  rules: [],
  isLoaded: false,

  loadRules: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    startListLoad('merchantRules', accountId);
    try {
      const rules = await api.listRules();
      set({ rules, isLoaded: true });
      endListLoad('merchantRules', accountId, true);
    } catch {
      // No message here; the merchants screen offers a retry.
      endListLoad('merchantRules', accountId, false);
    }
  },

  getRuleForMerchant: (merchant: string) => {
    const normalized = merchant.trim().toLowerCase();
    const rule = get().rules.find((r) => r.merchantNormalized === normalized);
    return rule?.categoryId ?? null;
  },

  deleteRule: async (id: string) => {
    // Optimistic remove
    set((s) => ({ rules: s.rules.filter((r) => r.id !== id) }));
    try {
      await api.deleteRule(id);
    } catch {
      // Re-sync on failure so UI reflects server truth
      get().loadRules();
    }
  },

  previewReapply: (ruleId: string) => api.previewReapplyRule(ruleId),

  reapplyRule: async (ruleId: string, categoryIds: string[]) => {
    const { updated } = await api.reapplyRule(ruleId, categoryIds);
    return updated;
  },

  reset: () => set({ rules: [], isLoaded: false }),
}));
