/**
 * The receipt file carried from a failed scan into the manual expense form.
 * Contract: `docs/contracts/manual-receipt-attachment.md`.
 */
export interface ManualAttachment {
  kind: 'image' | 'pdf';
  /** Images: the parts of one receipt, top first. PDF: one entry. */
  uris: string[];
  /** Web: the waiting receipt that still owns the photo; it goes once the expense holds it. */
  queuedId?: string;
}

/**
 * One in-memory slot. The route carries only an id, so a deep link cannot name a
 * file to upload, and a web data URL never has to fit in a route param.
 */
let slot: { id: string; attachment: ManualAttachment } | null = null;
let seq = 0;

export function offerAttachment(attachment: ManualAttachment): string {
  seq += 1;
  slot = { id: `${Date.now()}-${seq}`, attachment };
  return slot.id;
}

export function peekAttachment(id: string | undefined): ManualAttachment | null {
  return id && slot?.id === id ? slot.attachment : null;
}

/**
 * What the persisted draft records. Web data/blob URLs never go in: an empty
 * `uris` remembers that there was a file, so a resumed form says it is gone.
 */
export function persistableAttachment(a: ManualAttachment | null): ManualAttachment | null {
  if (!a) return null;
  return a.uris.every((u) => u.startsWith('file:')) ? a : { kind: a.kind, uris: [] };
}
