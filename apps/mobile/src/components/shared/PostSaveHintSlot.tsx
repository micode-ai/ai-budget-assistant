import { useEffect, useLayoutEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ContextHint } from '@/components/shared/ContextHint';
import { CategoryMergeSheet } from '@/components/settings/categories/CategoryMergeSheet';
import type { Landing } from '@/features/contextHints/postSaveQueue';
import { usePostSaveHint } from '@/features/contextHints/usePostSaveHint';

interface Props {
  landing: Landing;
  /** What only the screen knows: it draws the first-week card / an anomaly alert (silences the hint). */
  screen?: { firstWeekVisible?: boolean; anomalyVisible?: boolean };
  /**
   * Reports whether the hint is drawn (the screen's other slots step back — `pickScreenSlot`) and
   * whether it offers all-accounts (the home's "For you" then skips that feature).
   */
  onShown?(shown: boolean, offersAllAccounts: boolean): void;
  /** Applied around the hint only when one shows, so an absent hint takes no space. */
  containerStyle?: StyleProp<ViewStyle>;
}

const NO_SCREEN = {};

/**
 * The top slot of a landing screen (home, transactions; phone and desktop web): the post-save hint
 * claimed from the session queue, plus the merge sheet H5 opens. `ContextHint` adapts its own layout
 * to the width. Renders nothing when no hint is claimed.
 */
export function PostSaveHintSlot({ landing, screen = NO_SCREEN, onShown, containerStyle }: Props) {
  const { view, mergeSheet, offersAllAccounts } = usePostSaveHint(landing, screen);
  const shown = view !== null;

  // A layout effect, so the screen's other slots (H2, H6) step back before the frame is painted —
  // with a passive effect both hints showed for one frame.
  useLayoutEffect(() => {
    onShown?.(shown, offersAllAccounts);
  }, [onShown, shown, offersAllAccounts]);

  // Unmounted (the desktop dashboard swaps to its loader or first-run panel): the screen's other
  // slots must not stay suppressed by a hint that is no longer drawn.
  const latestOnShown = useRef(onShown);
  latestOnShown.current = onShown;
  useEffect(() => () => latestOnShown.current?.(false, false), []);

  return (
    <>
      {view ? (
        <View style={containerStyle}>
          <ContextHint
            text={view.text}
            actionLabel={view.actionLabel}
            onAction={view.onAction}
            onDismiss={view.onDismiss}
            variant="card"
          />
        </View>
      ) : null}
      <CategoryMergeSheet {...mergeSheet} />
    </>
  );
}
