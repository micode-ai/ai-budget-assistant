export type DroppedKind = 'statement' | 'pdf' | 'image';

/** What `POST /import/bank/preview` accepts. */
export const STATEMENT_MAX_BYTES = 5 * 1024 * 1024;

export function droppedKind(file: { name: string; type: string }): DroppedKind | null {
  const name = file.name.toLowerCase();
  // The extension first: Windows reports a .csv as `application/vnd.ms-excel`.
  if (/\.(csv|xlsx|ofx|qfx)$/.test(name)) return 'statement';
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  // Not HEIC or SVG: the browser cannot decode the first, and the second is not a photo.
  if (/\.(heic|heif)$/.test(name) || /^image\/(heic|heif|svg)/.test(file.type)) return null;
  if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/.test(name)) return 'image';
  return null;
}

/** The transactions screen takes one file: the first it knows what to do with. */
export function routeDroppedFiles<T extends { name: string; type: string }>(
  files: T[],
): { file: T; kind: DroppedKind; skipped: number } | { file: null; kind: null; skipped: number } {
  for (const file of files) {
    const kind = droppedKind(file);
    if (kind) return { file, kind, skipped: files.length - 1 };
  }
  return { file: null, kind: null, skipped: files.length };
}
