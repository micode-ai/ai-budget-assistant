import { Badge } from "@/components/ui/badge";
import type { SubscriptionTier } from "@/types";

const tierConfig: Record<SubscriptionTier, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  free: { label: "Free", variant: "secondary" },
  pro: { label: "Pro", variant: "default" },
  business: { label: "Business", variant: "outline" },
};

/**
 * `complimentary` marks a paid tier an admin granted with no payment behind it. It is rendered
 * as a second badge rather than a third tier, because the tier itself is real — what differs is
 * that no money backs it, and every MRR figure excludes these users.
 *
 * `cancelsAt` marks a paid tier the user cancelled in the Stripe portal: the tier stays real until
 * the paid period (or trial) ends, then Stripe's `subscription.deleted` drops it to free. Without
 * the mark a cancelled user reads as plain Pro. Pass an empty string when the date is unknown.
 */
export function TierBadge({
  tier,
  complimentary = false,
  cancelsAt,
}: {
  tier: SubscriptionTier;
  complimentary?: boolean;
  cancelsAt?: string | null;
}) {
  const config = tierConfig[tier] || tierConfig.free;
  const cancelling = tier !== "free" && cancelsAt != null;
  if (!complimentary && !cancelling) return <Badge variant={config.variant}>{config.label}</Badge>;
  const cancelDate = cancelsAt ? new Date(cancelsAt).toLocaleDateString() : "";
  return (
    <span className="inline-flex items-center gap-1">
      <Badge variant={config.variant}>{config.label}</Badge>
      {complimentary && (
        <Badge
          variant="outline"
          className="border-amber-500 text-amber-700 dark:text-amber-400"
          title="Granted manually — no payment. Excluded from MRR."
        >
          Comped
        </Badge>
      )}
      {cancelling && (
        <Badge
          variant="outline"
          className="border-red-500 text-red-700 dark:text-red-400"
          title="Cancelled in the Stripe portal. Keeps the tier until the period ends, then drops to Free."
        >
          {cancelDate ? `Cancels ${cancelDate}` : "Cancelling"}
        </Badge>
      )}
    </span>
  );
}
