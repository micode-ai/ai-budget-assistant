/**
 * Pure arithmetic for splitting a bill among diners. No IO, no clock, no
 * injected services — deterministic given its inputs.
 *
 * The rounding remainder always goes to the payer, never a participant:
 * each participant's share is rounded DOWN to the cent, and the payer's
 * share is computed as `billTotal - sum(participant shares)`. That
 * subtraction (not "last entry gets the leftover") is what makes the
 * remainder land on the payer regardless of argument order.
 *
 * All arithmetic below is done in integer cents. Money inputs (item
 * prices, bill totals) are meant to be exact cent values, but
 * `price * 100` can land a hair below the intended integer purely from
 * binary floating-point representation (e.g. `19.99 * 100 === 1998.9999999999998`).
 * Converting with `Math.round` once, up front, snaps each input back to
 * the integer cents it actually represents; only the division of an
 * item's price among its claimants is allowed to be fractional, and only
 * `Math.floor` — never `Math.round` — is applied to that fractional
 * result, which is what keeps the rounding remainder with the payer.
 */

export interface SplitItem {
  id: string;
  totalPrice: number;
  lineDiscount?: number;
}

export interface ItemAssignment {
  participantId: string;
  itemIds: string[];
  /** Explicit share of a given line, in basis points (1/100th of a percent, so
   * 6000 = 60%). Keyed by item id; an entry is only present for a line whose
   * split the payer set by hand.
   *
   * A line with NO explicit share anywhere divides equally among its claimants
   * — the behaviour every split created before this field existed relies on,
   * and still the default. A line with ANY explicit share uses the explicit
   * numbers, and a claimant without one on that line takes nothing.
   *
   * The shares of one line deliberately need not add up to 10000: whatever is
   * left over belongs to the PAYER, exactly as an entirely unclaimed line does
   * and exactly as `ownShare` is the remainder of the whole bill. That is what
   * lets "60% his, 40% mine" be expressed without the payer having to exist as
   * a participant row. */
  itemShareBp?: Record<string, number>;
}

export interface ParticipantShare {
  participantId: string;
  amount: number;
}

export interface SplitResult {
  shares: ParticipantShare[];
  ownShare: number;
}

/**
 * Splits a scanned receipt's line items among the participants who claimed
 * them. An item claimed by N participants is divided equally among them;
 * an item nobody claimed stays with the payer. Each participant's total is
 * rounded down to the cent; the payer absorbs whatever is left over
 * (unclaimed items plus every participant's rounding remainder).
 *
 * `ownShare` can be negative when the assignments' items add up to more
 * than `billTotal` — this function does not validate that relationship
 * (that lives in the service layer), so callers should not assume the
 * result is always non-negative.
 */
/** Coerce a stored basis-point share into [0, 10000]. Anything absent or
 * non-finite reads as zero rather than throwing: this module is pure
 * arithmetic over data the service has already validated, and a share it
 * cannot make sense of must never be able to invent money. */
function clampBp(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(10000, Math.max(0, value));
}

export function resolveItemSplit(
  items: SplitItem[],
  assignments: ItemAssignment[],
  billTotal: number,
  discountAmount = 0,
): SplitResult {
  const claimantCountByItem = new Map<string, number>();
  for (const assignment of assignments) {
    for (const itemId of assignment.itemIds) {
      claimantCountByItem.set(itemId, (claimantCountByItem.get(itemId) ?? 0) + 1);
    }
  }

  // Integer cents, rounded once up front — see the module docstring.
  // For each item, compute the net price after applying its per-line discount (if any).
  // lineDiscount is the amount OFF that line, so net = gross - discount.
  const netPriceCentsById = new Map<string, number>();
  for (const item of items) {
    const grossCents = Math.round(item.totalPrice * 100);
    const lineDiscountCents = Math.round((item.lineDiscount ?? 0) * 100);
    const netCents = grossCents - lineDiscountCents;
    netPriceCentsById.set(item.id, Math.max(0, netCents)); // floor at 0
  }

  // A line is "hand-split" when anyone claiming it carries an explicit share for
  // it. Deciding this per LINE (not per participant, and not per split) is what
  // lets one receipt mix both: the wine divided 60/40 by hand sits happily next
  // to the bread left to divide equally.
  const handSplitItems = new Set<string>();
  for (const assignment of assignments) {
    for (const itemId of Object.keys(assignment.itemShareBp ?? {})) {
      handSplitItems.add(itemId);
    }
  }

  const participantCentsTotals = new Map<string, number>();
  for (const assignment of assignments) {
    // Ensure every participant appears in the output even if every item id
    // they claimed turns out to be unknown (share of 0), and even if this
    // is not their first assignment entry (accumulate, don't overwrite).
    if (!participantCentsTotals.has(assignment.participantId)) {
      participantCentsTotals.set(assignment.participantId, 0);
    }
    for (const itemId of assignment.itemIds) {
      const netPriceCents = netPriceCentsById.get(itemId);
      if (netPriceCents === undefined) continue; // unknown item id: no charge, no payer credit
      const claimants = claimantCountByItem.get(itemId) ?? 1;
      // Explicit share wins; on a hand-split line a claimant with no share of
      // its own takes nothing (their part was given away to someone else or
      // kept by the payer), rather than silently falling back to an equal
      // slice that would double-charge the line.
      const fraction = handSplitItems.has(itemId)
        ? clampBp(assignment.itemShareBp?.[itemId]) / 10000
        : 1 / claimants;
      const current = participantCentsTotals.get(assignment.participantId) ?? 0;
      participantCentsTotals.set(assignment.participantId, current + netPriceCents * fraction);
    }
  }

  // Build `shares` from the deduplicated participant map, not by re-walking
  // `assignments` — a participant can legally appear in more than one
  // assignment entry, and re-walking would emit one row per occurrence,
  // each carrying the participant's already-summed (full) total.
  //
  // Discount handling: there are two types of discounts on receipts:
  // 1. Per-line discounts (e.g., "OPUST PIWO -7.59") - already subtracted from
  //    the line's net price in netPriceCentsById
  // 2. Basket-wide discounts (e.g., Lidl Plus coupon) - applied to the whole
  //    basket after per-line discounts.
  //
  // The participant's charge for a line is: netPrice * fraction * discountFactor
  // where discountFactor = (sumOfNetPrices - basketDiscount) / sumOfNetPrices
  //
  // Only a basket discount strictly between zero and the net line sum scales anything;
  // anything else (no discount, no lines, or data where the discount swallows
  // the whole basket) leaves the amounts exactly as they were.
  const linesSumNetCents = [...netPriceCentsById.values()].reduce((sum, c) => sum + c, 0);
  // `discountAmount` is the receipt's WHOLE discount (ABA-986), per-line ones
  // included — those are already off the net prices above, so only the rest is
  // a basket discount.
  const lineDiscountsCents = items.reduce((sum, i) => sum + Math.max(0, Math.round((i.lineDiscount ?? 0) * 100)), 0);
  const basketDiscountCents = Math.max(0, Math.round(discountAmount * 100) - lineDiscountsCents);
  const discountFactor =
    basketDiscountCents > 0 && linesSumNetCents > 0 && basketDiscountCents < linesSumNetCents
      ? (linesSumNetCents - basketDiscountCents) / linesSumNetCents
      : 1;

  const shares: ParticipantShare[] = [];
  let participantCentsSum = 0;
  for (const [participantId, cents] of participantCentsTotals) {
    const flooredCents = Math.floor(cents * discountFactor);
    shares.push({ participantId, amount: flooredCents / 100 });
    participantCentsSum += flooredCents;
  }

  const billTotalCents = Math.round(billTotal * 100);
  const ownShare = (billTotalCents - participantCentsSum) / 100;

  return { shares, ownShare };
}

/**
 * Splits a bill with no line items evenly among the participants PLUS the
 * payer (the payer is one of the diners, not an extra head). Each
 * participant's share is rounded down to the cent; the payer's share is
 * `billTotal - sum(participant shares)`, so the payer structurally absorbs
 * the remainder regardless of how many participants there are or the
 * order they were passed in.
 *
 * `ownShare` can be negative in principle if `billTotal` is negative or
 * otherwise inconsistent with `participantIds` — this function does not
 * validate its inputs (that lives in the service layer), so callers
 * should not assume the result is always non-negative.
 */
export function resolveEqualSplit(participantIds: string[], billTotal: number): SplitResult {
  const headCount = participantIds.length + 1; // + the payer

  // Integer cents, rounded once up front — see the module docstring.
  const billTotalCents = Math.round(billTotal * 100);
  const perHeadCents = Math.floor(billTotalCents / headCount);

  const shares: ParticipantShare[] = participantIds.map((participantId) => ({
    participantId,
    amount: perHeadCents / 100,
  }));

  const participantCentsSum = perHeadCents * participantIds.length;
  const ownShare = (billTotalCents - participantCentsSum) / 100;

  return { shares, ownShare };
}

/** One line the participant claimed, plus how many people claimed it. */
export interface ClaimedLine {
  id: string;
  totalPrice: number;
  /** Per-line discount for this item, if any. */
  lineDiscount?: number;
  /** Total claimants of this line INCLUDING the participant being rendered.
   *  Anything below 1 is read as 1 — a line a participant claimed always has
   *  at least one claimant. Ignored when `shareBp` is set. */
  claimantCount: number;
  /** This participant's explicit share of the line in basis points (ABA-550).
   *  Absent = the line is divided equally among `claimantCount` claimants. */
  shareBp?: number;
}

export interface LineShare {
  id: string;
  /** This participant's share of the line, in currency units. */
  amount: number;
  /** Echo of `claimantCount` after normalization; 1 means "not shared". */
  sharedWith: number;
  /** Echo of the explicit share in basis points when the payer set one, so the
   *  guest page can say "your 60%" instead of the untrue "divided by 2". */
  shareBp?: number;
}

/**
 * Splits a participant's OWN total across the lines they claimed, so the guest
 * page can show what each line costs *them* rather than what it cost outright.
 *
 * Rendering `item.totalPrice` per line is only correct while nobody shares a
 * line: a 60 bottle claimed by three people is 20 to each of them, and a page
 * that prints "60" above a total of "20" is the reason this function exists.
 *
 * `totalAmount` is the participant's STORED amount (what `resolveItemSplit`
 * computed at creation and what the page prints as their total) — it is not
 * recomputed here. That is deliberate: recomputing means re-summing
 * `price / claimants` in floating point, and the result depends on the order
 * the lines happen to arrive in, so the lines could disagree with the total by
 * a cent purely from addition order. Allocating against the stored number
 * makes the invariant "lines add up to the total" true by construction.
 *
 * Each line is floored to the cent and the leftover cents are handed out by
 * largest fractional remainder (ties by line order, so the output is
 * deterministic). Flooring n lines can only ever lose less than n cents, so a
 * leftover of n or more is not rounding — it means the participant was charged
 * for something these lines do not account for, the reachable case being a
 * claimed line soft-deleted after the split was created. Padding the survivors
 * then would overstate what each surviving thing cost, so nothing is
 * distributed at all and the lines honestly add up to less than the total.
 */
/** One live participant's current line-item claims, as stored on
 * `ReceiptSplitParticipant.itemIds` — the snapshot `reassignSplitItem` needs
 * to know what to leave untouched. */
export interface ParticipantAssignmentSnapshot {
  participantId: string;
  itemIds: string[];
  /** Hand-set shares (basis points by item id); see `ItemAssignment.itemShareBp`. */
  itemShareBp?: Record<string, number>;
}

/**
 * Reassigns ONE item's claimants within an existing item-mode split, leaving
 * every OTHER item's claims exactly as they were, then recomputes every
 * participant's share via the existing `resolveItemSplit` (ABA-546, in-place
 * line reassignment — see docs/contracts/receipt-split-in-place-reassignment.md).
 *
 * Pure — no IO, no clock. `current` MUST include every LIVE participant of
 * the split, not just the ones already on `itemId`: a participant omitted
 * here would silently lose their existing claims on every OTHER item too,
 * since `resolveItemSplit` only sees the `assignments` array this function
 * builds.
 *
 * `newClaimantIds` REPLACES `itemId`'s claimant list outright (not a
 * toggle/merge) — the caller (the service layer) is responsible for deciding
 * what the new full list should be; this function only applies it.
 *
 * Hand-set shares of the OTHER lines are kept; `itemId`'s own are dropped, as
 * they were set for different claimants, so it divides equally.
 */
export function reassignSplitItem(
  items: SplitItem[],
  current: ParticipantAssignmentSnapshot[],
  itemId: string,
  newClaimantIds: string[],
  billTotal: number,
  discountAmount = 0,
): { assignments: ItemAssignment[]; result: SplitResult } {
  const claimantSet = new Set(newClaimantIds);
  const assignments: ItemAssignment[] = current.map((p) => {
    const withoutTarget = p.itemIds.filter((id) => id !== itemId);
    const itemIds = claimantSet.has(p.participantId) ? [...withoutTarget, itemId] : withoutTarget;
    const { [itemId]: _replaced, ...keptShares } = p.itemShareBp ?? {};
    return {
      participantId: p.participantId,
      itemIds,
      ...(Object.keys(keptShares).length > 0 && { itemShareBp: keptShares }),
    };
  });

  return { assignments, result: resolveItemSplit(items, assignments, billTotal, discountAmount) };
}

export function allocateItemShares(lines: ClaimedLine[], totalAmount: number): LineShare[] {
  const totalCents = Math.round(totalAmount * 100);

  // Each line's honest weight: its NET price times this participant's share of it —
  // a per-line discount (if any) is subtracted first, then the participant's share.
  // An explicit hand-set share when the payer gave one, otherwise an equal slice
  // among the line's claimants.
  const weighted = lines.map((line) => {
    const sharedWith = line.claimantCount >= 1 ? Math.floor(line.claimantCount) : 1;
    const hasShare = typeof line.shareBp === 'number' && Number.isFinite(line.shareBp);
    const fraction = hasShare
      ? Math.min(10000, Math.max(0, line.shareBp as number)) / 10000
      : 1 / sharedWith;
    // Net price: gross minus per-line discount (if any)
    const lineGrossCents = Math.round(line.totalPrice * 100);
    const lineDiscountCents = Math.round((line.lineDiscount ?? 0) * 100);
    const lineNetCents = Math.max(0, lineGrossCents - lineDiscountCents);
    // Integer cents, rounded once up front — see the module docstring.
    return {
      id: line.id,
      sharedWith,
      shareBp: hasShare ? Math.min(10000, Math.max(0, line.shareBp as number)) : undefined,
      weight: lineNetCents * fraction,
    };
  });

  // The stored amount is authoritative, and a receipt-wide discount (ABA-549)
  // makes it SMALLER than the gross line weights add up to. Without this cap the
  // page would show lines summing to more than the guest is being asked for —
  // the one thing this function exists to prevent.
  //
  // Capped at 1 rather than scaled both ways on purpose: when the weights fall
  // SHORT of the stored total it is not rounding but a claimed line that was
  // soft-deleted after the split was created, and inflating the survivors to
  // cover the gap would overstate what each of them actually cost. In that case
  // the lines honestly add up to less than the total, which is the behaviour the
  // leftover guard below was written for.
  const weightSum = weighted.reduce((sum, w) => sum + w.weight, 0);
  const cap = weightSum > 0 ? Math.min(1, totalCents / weightSum) : 0;

  const exact = weighted.map((w) => ({ ...w, cents: w.weight * cap }));

  const allocated = exact.map((entry) => Math.floor(entry.cents));
  const flooredSum = allocated.reduce((sum, cents) => sum + cents, 0);
  const rawLeftover = totalCents - flooredSum;
  let leftover = rawLeftover < exact.length ? rawLeftover : 0;

  const byRemainder = exact
    .map((entry, index) => ({ index, remainder: entry.cents - Math.floor(entry.cents) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (const { index } of byRemainder) {
    if (leftover <= 0) break;
    allocated[index] += 1;
    leftover -= 1;
  }

  return exact.map((entry, index) => ({
    id: entry.id,
    amount: allocated[index] / 100,
    sharedWith: entry.sharedWith,
    shareBp: entry.shareBp,
  }));
}
