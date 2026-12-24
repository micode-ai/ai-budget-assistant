import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { vehiclesCache } from '@/features/vehicles/vehiclesCache';
import type { UserSubscription, BillingCycle, PolicyType } from '@budget/shared-types';

/**
 * Last loaded list per account, so the offline Safe-to-Spend can still count
 * upcoming renewals (ABA-772). Keyed by account: a figure must never be built
 * from another account's subscriptions.
 */
const subsStorage = new MMKV({ id: 'user-subscriptions' });

export function readCachedSubscriptions(accountId: string): UserSubscription[] {
  try {
    const raw = subsStorage.getString(`subs:${accountId}`);
    return raw ? (JSON.parse(raw) as UserSubscription[]) : [];
  } catch {
    return [];
  }
}

function writeCachedSubscriptions(accountId: string, subscriptions: UserSubscription[]): void {
  try {
    subsStorage.set(`subs:${accountId}`, JSON.stringify(subscriptions));
  } catch {
    // best-effort cache
  }
}

interface CreateInput {
  name: string;
  amount: number;
  currencyCode: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  categoryId?: string;
  notes?: string;
  detectedFrom?: string;
  policyType?: PolicyType;
  policyNumber?: string;
  policyRenewalDate?: string;
  vehicleId?: string;
}

interface UpdateInput {
  name?: string;
  amount?: number;
  currencyCode?: string;
  billingCycle?: BillingCycle;
  nextRenewalDate?: string;
  categoryId?: string | null;
  notes?: string | null;
  isActive?: boolean;
  cancelledAt?: string;
  policyType?: PolicyType;
  policyNumber?: string | null;
  policyRenewalDate?: string | null;
  vehicleId?: string | null;
}

interface UserSubscriptionState {
  subscriptions: UserSubscription[];
  isLoading: boolean;
  error: string | null;
  /** The account `subscriptions` was last successfully loaded for (null = not loaded / reset). */
  loadedAccountId: string | null;
  /** The account `error` belongs to (null = no error). */
  errorAccountId: string | null;

  loadSubscriptions: () => Promise<void>;
  createSubscription: (dto: CreateInput) => Promise<UserSubscription>;
  updateSubscription: (id: string, patch: UpdateInput) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  getTotalMonthlyEquivalent: () => number;
  getActiveCount: () => number;
  reset: () => void;
}

let loadSeq = 0;

/** A car policy drives its vehicle's insurance date and costs, so the vehicle list is stale after a write. */
function refreshVehiclesFor(sub: UserSubscription | undefined): void {
  if (sub?.policyType !== 'car' && !sub?.vehicleId) return;
  // The request carries the CURRENT account's header: another account's list is only dropped.
  if (useAccountStore.getState().currentAccountId !== sub.accountId) {
    vehiclesCache.delete(sub.accountId);
    return;
  }
  api
    .getVehicles()
    .then((list) => vehiclesCache.set(sub.accountId, list))
    .catch((err) => console.warn('[vehicles] reload failed', err));
}

export const useUserSubscriptionStore = create<UserSubscriptionState>((set, get) => ({
  subscriptions: [],
  isLoading: false,
  error: null,
  loadedAccountId: null,
  errorAccountId: null,

  async loadSubscriptions() {
    const accountId = useAccountStore.getState().currentAccountId;
    const seq = ++loadSeq;
    set({ isLoading: true, error: null, errorAccountId: null });
    try {
      const subscriptions = await api.list();
      // The account changed mid-load: drop the result (and its cache write) entirely.
      if (useAccountStore.getState().currentAccountId !== accountId) {
        if (seq === loadSeq) set({ isLoading: false });
        return;
      }
      set({ subscriptions, isLoading: false, loadedAccountId: accountId });
      if (accountId) writeCachedSubscriptions(accountId, subscriptions);
    } catch (e) {
      if (useAccountStore.getState().currentAccountId !== accountId) {
        if (seq === loadSeq) set({ isLoading: false });
        return;
      }
      set({ isLoading: false, errorAccountId: accountId, error: e instanceof Error ? e.message : 'Failed to load subscriptions' });
    }
  },

  async createSubscription(dto) {
    const sub = await api.create(dto);
    set((s) => ({ subscriptions: [sub, ...s.subscriptions] }));
    refreshVehiclesFor(sub);
    return sub;
  },

  async updateSubscription(id, patch) {
    const before = get().subscriptions.find((s) => s.id === id);
    const updated = await api.update(id, patch);
    // Unlinked or retyped rows no longer say so themselves; the previous copy does.
    refreshVehiclesFor(before?.vehicleId ? before : updated);
    set((s) => ({
      subscriptions: s.subscriptions.map((sub) => (sub.id === id ? updated : sub)),
    }));
  },

  async deleteSubscription(id) {
    const before = get().subscriptions.find((s) => s.id === id);
    await api.remove(id);
    refreshVehiclesFor(before);
    set((s) => ({ subscriptions: s.subscriptions.filter((sub) => sub.id !== id) }));
  },

  getTotalMonthlyEquivalent() {
    return get()
      .subscriptions.filter((s) => s.isActive)
      .reduce((sum, s) => sum + s.monthlyEquivalent, 0);
  },

  getActiveCount() {
    return get().subscriptions.filter((s) => s.isActive).length;
  },

  reset() {
    set({ subscriptions: [], isLoading: false, error: null, loadedAccountId: null, errorAccountId: null });
  },
}));
