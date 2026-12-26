const held: Partial<Record<'statement' | 'receipt', string>> = {};

/**
 * An object URL for a dropped file. One per slot, revoked when the next drop takes the slot:
 * the flow that reads it (import mapper, the manual form after a failed scan) outlives the drop.
 */
export function droppedObjectUrl(slot: 'statement' | 'receipt', file: Blob): string {
  const previous = held[slot];
  if (previous) URL.revokeObjectURL(previous);
  const url = URL.createObjectURL(file);
  held[slot] = url;
  return url;
}
