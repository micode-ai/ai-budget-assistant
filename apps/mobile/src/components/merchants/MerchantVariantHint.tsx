import { useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ContextHint } from '@/components/shared/ContextHint';
import { useMerchantVariantHint } from '@/features/contextHints/useMerchantVariantHint';
import { MerchantActionsHost, type MerchantActionsHandle } from './MerchantActionsHost';

interface Props {
  /** The merchants currently picked in the filter (phone pill / desktop facet values). */
  picked: readonly string[];
  variant?: 'card' | 'inline';
  /** Applied around the hint only when one shows, so an absent hint takes no space. */
  containerStyle?: StyleProp<ViewStyle>;
  /** After the merge: the filter swaps the merged-away names for the target (`replaceMergedMerchants`). */
  onMerged?: (sources: string[], target: string) => void;
  /**
   * A slot ranked above this one draws its hint (`pickScreenSlot`, one hint per screen): draw
   * nothing. The merge host stays mounted, so an open merge sheet is not torn down.
   */
  suppressed?: boolean;
}

/**
 * H6 under the merchant filter — "these names look like one shop" — and the merge sheet it opens,
 * prefilled with the group (the same confirm flow as Merchants settings). Renders nothing when no
 * picked merchant has variants.
 */
export function MerchantVariantHint({ picked, variant = 'card', containerStyle, onMerged, suppressed = false }: Props) {
  const decided = useMerchantVariantHint(picked);
  const view = suppressed ? null : decided;
  const host = useRef<MerchantActionsHandle>(null);
  return (
    <>
      {view ? (
        <View style={containerStyle}>
          <ContextHint
            text={view.text}
            actionLabel={view.actionLabel}
            onAction={() => host.current?.openMerge(view.group.members, view.group.canonical)}
            onDismiss={view.onDismiss}
            variant={variant}
          />
        </View>
      ) : null}
      <MerchantActionsHost ref={host} onMerged={onMerged} />
    </>
  );
}
