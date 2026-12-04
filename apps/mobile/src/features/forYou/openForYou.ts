/**
 * Opening the "For you" feature from the card (body or "Try it").
 *
 * The visit ledger normally learns a feature was opened from the route the user lands on
 * (`visitRoutes`). That is not enough here: an entry can route to a screen it deliberately does not
 * claim as a visit (`installments` opens `/debts`, which the catalog must not read as "installments
 * tried"), and then the card came back on every launch. The spec's rule is that opening the
 * suggestion counts as opening the feature — so the card marks it visited itself, BEFORE navigating,
 * for every rule. Pure (dependencies passed in) so it is testable without a renderer.
 */
export interface OpenForYouDeps {
  markVisited: (ids: string[]) => void;
  push: (href: string) => void;
}

export function openForYou(featureId: string, href: string, deps: OpenForYouDeps): void {
  deps.markVisited([featureId]);
  deps.push(href);
}
