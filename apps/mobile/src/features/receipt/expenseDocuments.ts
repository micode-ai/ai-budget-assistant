/** Mirrors the API limits in `expense-documents.util.ts`. */
export const EXPENSE_DOCUMENTS_MAX = 3;
export const EXPENSE_DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;

export function formatDocumentSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Decoded size of a base64 string without decoding it. */
export function base64ByteLength(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

export function documentErrorKey(err: unknown): 'limit' | 'size' | 'type' | 'encrypted' | 'generic' {
  const msg = String((err as { message?: string })?.message ?? err);
  if (msg.includes('documents_limit')) return 'limit';
  if (msg.includes('document_size')) return 'size';
  if (msg.includes('document_mime')) return 'type';
  if (msg.includes('documents_encrypted')) return 'encrypted';
  return 'generic';
}
