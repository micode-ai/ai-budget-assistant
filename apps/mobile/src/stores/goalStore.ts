import { create } from 'zustand';
import { api } from '@/services/api';
import { useAccountStore } from './accountStore';
import type { SavingsGoal, GoalPlan, GoalContribution } from '@budget/shared-types';

interface GoalProgressData {
  goal: SavingsGoal;
  percentComplete: number;
  onTrack: boolean;
  projectedCompletionDate: string;
  monthlyNeeded: number;
  behindByAmount: number;
}

interface GoalState {
  goals: SavingsGoal[];
  contributions: Record<string, GoalContribution[]>;
  isLoading: boolean;
  error: string | null;
  /** The account `goals` was last successfully loaded for (null = not loaded / reset). */
  loadedAccountId: string | null;
  /** The account `error` belongs to (null = no error), so a screen can show a retry only for the current account. */
  errorAccountId: string | null;

  loadGoals: () => Promise<void>;
  createGoal: (dto: { name: string; targetAmount: number; currencyCode: string; deadline: string }) => Promise<{ goal: SavingsGoal; plan: GoalPlan }>;
  updateGoal: (id: string, dto: { name?: string; targetAmount?: number; deadline?: string; currentAmount?: number; status?: string }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  getProgress: (id: string) => Promise<GoalProgressData>;
  loadContributions: (id: string) => Promise<void>;
  regeneratePlan: (id: string) => Promise<{ goal: SavingsGoal; plan: GoalPlan }>;
  reset: () => void;
}

let loadSeq = 0;

export const useGoalStore = create<GoalState>()((set) => ({
  goals: [],
  contributions: {},
  isLoading: false,
  error: null,
  loadedAccountId: null,
  errorAccountId: null,

  loadGoals: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    const seq = ++loadSeq;
    set({ isLoading: true, error: null, errorAccountId: null });
    try {
      const goals = await api.getGoals();
      // The account changed mid-load: these goals belong to the previous one. Drop them entirely.
      if (useAccountStore.getState().currentAccountId !== accountId) {
        if (seq === loadSeq) set({ isLoading: false });
        return;
      }
      set({ goals, isLoading: false, loadedAccountId: accountId });
    } catch (err) {
      if (useAccountStore.getState().currentAccountId !== accountId) {
        if (seq === loadSeq) set({ isLoading: false });
        return;
      }
      set({
        isLoading: false,
        errorAccountId: accountId,
        error: err instanceof Error ? err.message : 'Failed to load goals',
      });
    }
  },

  createGoal: async (dto) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.createGoal(dto);
      set((state) => ({
        goals: [result.goal, ...state.goals],
        isLoading: false,
      }));
      return result;
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to create goal',
      });
      throw err;
    }
  },

  updateGoal: async (id, dto) => {
    try {
      const updated = await api.updateGoal(id, dto);
      set((state) => ({
        goals: state.goals.map((g) => (g.id === id ? updated : g)),
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to update goal' });
      throw err;
    }
  },

  deleteGoal: async (id) => {
    try {
      await api.deleteGoal(id);
      set((state) => ({
        goals: state.goals.filter((g) => g.id !== id),
        contributions: Object.fromEntries(
          Object.entries(state.contributions).filter(([k]) => k !== id),
        ),
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to delete goal' });
      throw err;
    }
  },

  getProgress: async (id) => {
    return api.getGoalProgress(id);
  },

  loadContributions: async (id) => {
    try {
      const rows = await api.getGoalContributions(id);
      set((state) => ({ contributions: { ...state.contributions, [id]: rows } }));
    } catch {
      // contributions are supplemental; silently fail
    }
  },

  regeneratePlan: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const result = await api.regenerateGoalPlan(id);
      set((state) => ({
        goals: state.goals.map((g) => (g.id === id ? result.goal : g)),
        isLoading: false,
      }));
      return result;
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to regenerate plan',
      });
      throw err;
    }
  },

  reset: () => {
    set({ goals: [], contributions: {}, isLoading: false, error: null, loadedAccountId: null, errorAccountId: null });
  },
}));
