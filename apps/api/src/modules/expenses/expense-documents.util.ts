import { BadRequestException } from '@nestjs/common';

/** Max documents per expense and the cap on one decoded file. */
export const EXPENSE_DOCUMENTS_MAX = 3;
export const EXPENSE_DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const EXPENSE_DOCUMENT_MAX_BASE64_CHARS = Math.ceil(EXPENSE_DOCUMENT_MAX_BYTES / 3) * 4;
export const EXPENSE_DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const NAME_MAX = 120;

export interface DecodedExpenseDocument {
  name: string;
  mimeType: string;
  data: Buffer;
}

/** Strips path separators and control characters; keeps the visible file name. */
export function sanitizeDocumentName(raw: unknown): string {
  if (typeof raw !== 'string') throw new BadRequestException('document_name');
  // eslint-disable-next-line no-control-regex
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').split(/[\\/]/).pop()!.trim().slice(0, NAME_MAX);
  if (!name) throw new BadRequestException('document_name');
  return name;
}

/** Validates and decodes one upload. Stable 400 codes: document_mime / document_empty / document_size / document_name. */
export function decodeExpenseDocument(input: { name?: unknown; mimeType?: unknown; dataBase64?: unknown }): DecodedExpenseDocument {
  const name = sanitizeDocumentName(input.name);
  let mimeType = typeof input.mimeType === 'string' ? input.mimeType.toLowerCase() : '';
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  if (!EXPENSE_DOCUMENT_MIME_TYPES.includes(mimeType)) throw new BadRequestException('document_mime');
  if (typeof input.dataBase64 !== 'string' || input.dataBase64.length === 0) throw new BadRequestException('document_empty');
  if (input.dataBase64.length > EXPENSE_DOCUMENT_MAX_BASE64_CHARS) throw new BadRequestException('document_size');
  const data = Buffer.from(input.dataBase64, 'base64');
  if (data.length === 0) throw new BadRequestException('document_empty');
  if (data.length > EXPENSE_DOCUMENT_MAX_BYTES) throw new BadRequestException('document_size');
  return { name, mimeType, data };
}
