import { useMemo, useRef } from 'react';
import { rangeBetween, rowId, type DayGroup } from '@/features/expenses/desktopTable';
import { computeHeaderCheckState } from '@/features/expenses/desktopSelection';
import { readShiftKey, stopEventPropagation } from './rowHelpers';

interface Args {
  dayGroups: DayGroup[];
  selectedIds: Set<string>;
  onToggleRow: (id: string) => void;
  onSelectIds: (ids: string[]) => void;
  onClearSelection: () => void;
}

/** Checkbox selection: header tri-state, plain toggle, shift-click range. */
export function useTransactionSelection({ dayGroups, selectedIds, onToggleRow, onSelectIds, onClearSelection }: Args) {
  // Shift-click anchor. A plain click always MOVES the anchor; a shift-click
  // never does, so repeated shift-clicks keep extending/shrinking the same
  // range until the next plain click — the Explorer/Finder/Sheets convention.
  const shiftAnchorRef = useRef<string | null>(null);

  // The visible, SELECTABLE (expense-only) ids in the exact order the table
  // draws them — what `rangeBetween` must receive, so a shift-click never
  // selects a row the current sort/grouping doesn't show between two clicks.
  const visibleSelectableOrder = useMemo(
    () => dayGroups.flatMap((g) => g.rows).filter((r) => r.kind === 'expense').map(rowId),
    [dayGroups]
  );
  const hasSelection = selectedIds.size > 0;
  const headerState = useMemo(
    () => computeHeaderCheckState(visibleSelectableOrder, selectedIds),
    [visibleSelectableOrder, selectedIds]
  );

  const handleHeaderToggle = () => {
    if (headerState === 'checked') onClearSelection();
    else onSelectIds(visibleSelectableOrder);
  };

  // A range that comes back empty (anchor no longer visible under the current
  // sort/facets — `rangeBetween`'s own contract) falls back to a plain toggle.
  const handleCheckboxPress = (id: string, event: unknown) => {
    stopEventPropagation(event);
    if (readShiftKey(event) && shiftAnchorRef.current) {
      const ids = rangeBetween(shiftAnchorRef.current, id, visibleSelectableOrder);
      if (ids.length > 0) {
        onSelectIds(ids);
        return;
      }
    }
    shiftAnchorRef.current = id;
    onToggleRow(id);
  };

  return { hasSelection, headerState, handleHeaderToggle, handleCheckboxPress };
}
