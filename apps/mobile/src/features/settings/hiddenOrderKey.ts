/**
 * Hiding one key from a reorderable list without losing its place in the stored order.
 *
 * Desktop Settings → Widgets leaves out the `all_features` quick action: the desktop rail never
 * shows it (the top-bar search is desktop's way in), so its toggle would do nothing there. The
 * store's `reorder` appends any missing key to the end, so the list's reordered subset is handed
 * back through `restoreOrderKey` to keep the hidden key where the phone had it.
 */
export function omitOrderKey<K extends string>(order: readonly K[], key: K): K[] {
  return order.filter((k) => k !== key);
}

/** `next` is the reordered list without `key`; `previous` is the full order it came from. */
export function restoreOrderKey<K extends string>(next: readonly K[], previous: readonly K[], key: K): K[] {
  const at = previous.indexOf(key);
  if (at === -1) return [...next];
  const out = [...next];
  out.splice(Math.min(at, out.length), 0, key);
  return out;
}
