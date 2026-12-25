import type { ReceiptImagePart } from '@budget/shared-types';
import { uriToBase64 } from '@/utils/fileBase64';
import { compressAndEncodeImage } from './receiptImage';
import { buildReceiptImageFields } from './receiptParts';
import type { ManualAttachment } from './manualAttachment';

/**
 * The attachment as the receipt fields of a create, stored the way a successful
 * scan stores it. Throws when any file cannot be read: a receipt missing a part
 * would read as whole.
 */
export async function encodeAttachment(a: ManualAttachment) {
  // A resumed web draft knows there was a file but no longer has it.
  if (a.uris.length === 0) throw new Error('file_gone');
  if (a.kind === 'pdf') {
    const base64 = await uriToBase64(a.uris[0]);
    if (!base64) throw new Error('empty_file');
    return buildReceiptImageFields(base64, undefined, 'application/pdf');
  }
  const [first, ...others] = a.uris;
  const part1 = await compressAndEncodeImage(first);
  const rest: ReceiptImagePart[] = [];
  for (const uri of others) rest.push({ imageBase64: await compressAndEncodeImage(uri), mimeType: 'image/jpeg' });
  return buildReceiptImageFields(part1, rest);
}
