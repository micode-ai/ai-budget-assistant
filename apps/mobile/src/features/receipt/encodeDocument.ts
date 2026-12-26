import { uriToBase64 } from '@/utils/fileBase64';
import { compressAndEncodeImage } from '@/features/receipt/receiptImage';
import { EXPENSE_DOCUMENT_MAX_BYTES, base64ByteLength } from './expenseDocuments';

/**
 * A picked or shared file as a document upload body. Photos are downscaled like receipts, a PDF is
 * sent as is. Throws `document_size` when it is over the server's cap.
 */
export async function encodeDocument(file: {
  uri: string;
  mimeType: string;
  name: string;
  size?: number;
}): Promise<{ name: string; mimeType: string; dataBase64: string }> {
  const isImage = file.mimeType.startsWith('image/');
  if (!isImage && file.size && file.size > EXPENSE_DOCUMENT_MAX_BYTES) throw new Error('document_size');
  const dataBase64 = isImage ? await compressAndEncodeImage(file.uri) : await uriToBase64(file.uri);
  if (base64ByteLength(dataBase64) > EXPENSE_DOCUMENT_MAX_BYTES) throw new Error('document_size');
  const name = isImage && !/\.(jpe?g|png|webp)$/i.test(file.name) ? `${file.name}.jpg` : file.name;
  return { name, mimeType: isImage ? 'image/jpeg' : 'application/pdf', dataBase64 };
}
