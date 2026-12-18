jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn().mockImplementation(() => ({ getBoolean: () => undefined, set: jest.fn() })),
}));
jest.mock('@/stores/budgetStore', () => ({ useBudgetStore: { getState: jest.fn() } }));

import * as Haptics from 'expo-haptics';
import { haptics, snapshotOverBudget, hapticsAfterSave } from '../haptics';
import { useHapticsStore } from '@/stores/hapticsStore';
import { useBudgetStore } from '@/stores/budgetStore';

const setBudgets = (pcts: Record<string, number>) =>
  (useBudgetStore.getState as jest.Mock).mockReturnValue({
    budgets: Object.keys(pcts).map((id) => ({ id, isDeleted: false })),
    getBudgetProgress: (id: string) => ({ percentageUsed: pcts[id] }),
  });

describe('haptics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useHapticsStore.setState({ enabled: true });
  });

  it('fires when enabled and is silent when disabled', () => {
    haptics.success();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
    (Haptics.notificationAsync as jest.Mock).mockClear();
    useHapticsStore.setState({ enabled: false });
    haptics.success();
    haptics.selection();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it('warns only for a budget newly past 100%', () => {
    setBudgets({ a: 90 });
    const before = snapshotOverBudget();
    setBudgets({ a: 105 });
    hapticsAfterSave(before);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('warning');
  });

  it('plain success when already over before the save', () => {
    setBudgets({ a: 120 });
    const before = snapshotOverBudget();
    hapticsAfterSave(before);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });
});
