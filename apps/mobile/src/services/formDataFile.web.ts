import type { FormDataFile } from './formDataFile.utils';

export type { FormDataFile } from './formDataFile.utils';

/**
 * Appends a picked file to a multipart body in a browser.
 *
 * A browser's `FormData` does NOT understand React Native's `{ uri, name, type }`
 * descriptor: it stringifies the object and sends the text `"[object Object]"`
 * with no file part, so multer hands the controller `file === undefined`. That
 * is Sentry AI-BUDGET-V (`Cannot read properties of undefined (reading
 * 'buffer')` on `POST /import/bank/preview`), and it made bank import, Wise
 * import and the request-a-bank attachment dead on the web build.
 *
 * A document-picker `uri` on web is a `blob:` (or `data:`) URL, which `fetch`
 * reads; append the bytes as a real `Blob` with the file name.
 */
export async function appendFormDataFile(form: FormData, field: string, file: FormDataFile): Promise<void> {
  const blob = await (await fetch(file.uri)).blob();
  const typed = file.type && blob.type !== file.type ? new Blob([blob], { type: file.type }) : blob;
  form.append(field, typed, file.name);
}
