import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useHapticsStore } from '@/stores/hapticsStore';
import { useBudgetStore } from '@/stores/budgetStore';

/** Fire-and-forget: never throws, never awaited, no-op on web and when the setting is off. */
function fire(run: () => Promise<void>): void {
  if (Platform.OS === 'web') return;
  if (!useHapticsStore.getState().enabled) return;
  try {
    run().catch(() => {});
  } catch {
    /* a missing haptic engine is not an error */
  }
}

export const haptics = {
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  selection: () => fire(() => Haptics.selectionAsync()),
};

/** Ids of the budgets currently at or past 100%. Call BEFORE a save, pass to `hapticsAfterSave` after it. */
export function snapshotOverBudget(): Set<string> {
  const over = new Set<string>();
  try {
    const { budgets, getBudgetProgress } = useBudgetStore.getState();
    for (const b of budgets) {
      if (b.isDeleted) continue;
      const p = getBudgetProgress(b.id);
      if (p && p.percentageUsed >= 100) over.add(b.id);
    }
  } catch {
    /* progress is best-effort; a failure just means a plain success tap */
  }
  return over;
}

/** Warning when this save pushed a budget past 100%, otherwise success. */
export function hapticsAfterSave(before: Set<string>): void {
  const after = snapshotOverBudget();
  for (const id of after) {
    if (!before.has(id)) {
      haptics.warning();
      return;
    }
  }
  haptics.success();
}
